import { afterEach, expect, test, vi } from 'vitest'

import { startGeminiLiveVoice } from './gemini-live-voice'

afterEach(() => vi.unstubAllGlobals())

// Drive the actual socket reader. Calling the protocol handler directly would
// miss head-of-line blocking in the frame decoder.
async function openVoice(onAsk: () => Promise<string>) {
  const source = { connect: vi.fn(), start: vi.fn(), stop: vi.fn() }
  const processor = { connect: vi.fn(), onaudioprocess: null as null | ((event: AudioProcessingEvent) => void) }
  const createProcessor = vi.fn((_size: number) => processor)

  class Context {
    sampleRate = 48_000
    currentTime = 0
    createMediaStreamSource = () => source
    createMediaStreamDestination = () => ({ stream: {} })
    createAnalyser = () => ({ connect: vi.fn() })
    createScriptProcessor = createProcessor
    createGain = () => ({ gain: {}, connect: vi.fn() })
    createBuffer = () => ({ copyToChannel: vi.fn(), duration: 0.1 })
    createBufferSource = () => source
    close = vi.fn()
  }

  vi.stubGlobal('AudioContext', Context)
  vi.stubGlobal('Audio', class {})

  const socket = {
    send: vi.fn(),
    close: vi.fn(),
    readyState: WebSocket.OPEN,
    bufferedAmount: 0
  } as unknown as WebSocket

  const send = (data: unknown) => socket.onmessage!(new MessageEvent('message', { data }))
  const onStatus = vi.fn()

  const voice = await startGeminiLiveVoice(
    { onAsk, onDelegate: vi.fn(), onStatus, onError: vi.fn() },
    {
      createSession: async () => ({
        language: 'pl',
        model: 'test',
        provider: 'gemini',
        setup: {},
        token: 'test',
        voice: 'test',
        ws_url: 'wss://test'
      }),
      createSocket: () => {
        queueMicrotask(() => socket.onopen!(new Event('open')))

        return socket
      },
      getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) as unknown as MediaStream
    }
  )

  send(JSON.stringify({ setupComplete: {} }))
  await vi.waitFor(() => expect(onStatus).toHaveBeenCalledWith('listening'))

  return { voice, send, source, socket, processor, createProcessor, onStatus }
}

test('plays ordered frames and handles interruption and cancellation before a slow tool resolves', async () => {
  let finish!: (text: string) => void

  const onAsk = vi.fn(
    () =>
      new Promise<string>(resolve => {
        finish = resolve
      })
  )

  const { voice, send, source, socket, onStatus } = await openVoice(onAsk)

  try {
    send(
      JSON.stringify({ toolCall: { functionCalls: [{ id: 'a', name: 'ask_jarvis', args: { request: 'Raport' } }] } })
    )
    let decode!: (data: string) => void

    const audio = new Promise<string>(resolve => {
      decode = resolve
    })

    send({ text: () => audio })
    send(JSON.stringify({ serverContent: { interrupted: true } }))
    send(JSON.stringify({ toolCallCancellation: { ids: ['a'] } }))
    await vi.waitFor(() => expect(onAsk).toHaveBeenCalledOnce())
    expect(source.stop).not.toHaveBeenCalled()
    const inlineData = { data: 'AAE=', mimeType: 'audio/pcm;rate=24000' }
    decode(JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData }] } } }))
    await vi.waitFor(() => expect(source.stop).toHaveBeenCalledOnce())
    expect(source.start).toHaveBeenCalledBefore(source.stop)
    expect(onStatus).toHaveBeenLastCalledWith('listening')
    finish('late')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(socket.send).toHaveBeenCalledTimes(1) // setup only
  } finally {
    voice.stop()
  }
})

test('keeps capture frames short and bounds outgoing audio during network congestion', async () => {
  const { voice, socket, processor, createProcessor } = await openVoice(async () => '')

  try {
    const size = createProcessor.mock.calls[0][0]
    expect(size / 48_000).toBeLessThan(0.025)

    const capture = () =>
      processor.onaudioprocess!({
        inputBuffer: { getChannelData: () => new Float32Array(size) }
      } as unknown as AudioProcessingEvent)

    Object.assign(socket, { bufferedAmount: 100_000 })
    capture()
    expect(socket.send).toHaveBeenCalledTimes(1)
    Object.assign(socket, { bufferedAmount: 0 })
    capture()
    expect(socket.send).toHaveBeenCalledTimes(2)
    voice.setMuted(true)
    capture()
    expect(socket.send).toHaveBeenCalledTimes(2)
  } finally {
    voice.stop()
  }
})
