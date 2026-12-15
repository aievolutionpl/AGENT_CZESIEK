import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { getVoiceDesk } from '@/api/voice-desk'
import { createRealtimeVoiceSession } from '@/api/voice-realtime'
import { useI18n } from '@/i18n'
import { isJarvisMusicPhrase, startJarvisIntroMusic } from '@/lib/jarvis-intro-music'
import { createDeskTools } from '@/lib/live-voice/desk-tools'
import { startDeskWatcher } from '@/lib/live-voice/desk-watcher'
import { liveShortcut } from '@/lib/live-voice/interrupt-intent'
import { VoiceReportQueue } from '@/lib/live-voice/report-queue'
import { startLiveVoice } from '@/lib/live-voice/start'
import { describeDeskActivity, describeWorkProgress } from '@/lib/live-voice/work-progress'
import type { RealtimeVoiceSession, RealtimeVoiceStatus } from '@/lib/realtime-voice'
import { canCaptureScreen, captureScreenDataUrl } from '@/lib/screen-capture'
import { notify, notifyError } from '@/store/notifications'
import { requestForOwnedSession } from '@/store/session-states'
import { $subagentsBySession } from '@/store/subagents'
import { $speakerMuted } from '@/store/voice-output'
import { $voiceStopPhrase } from '@/store/voice-prefs'

import { type AgentReply, type ReplyMessage, submitAndAwaitReply } from './agent-reply'
import type { ConversationStatus } from './use-voice-conversation'

/** How long one `ask_jarvis` turn may run before the voice gives up on it. */
const ASK_TIMEOUT_MS = 5 * 60_000

/**
 * How long the Live model waits for an inline answer before it is released
 * with a short spoken acknowledgement. Long enough for a quick turn, short
 * enough that the voice never goes silent mid-conversation.
 */
const ASK_INLINE_BUDGET_MS = 3_500

/** How often a queued report is offered to the model (it retries while it speaks). */
const ANNOUNCEMENT_DRAIN_MS = 400

/** Bound even a stalled submission, and release the timer on normal completion. */
async function withDeadline<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: number | undefined

  const timeout = new Promise<T>(resolve => {
    timer = window.setTimeout(() => resolve(fallback), ms)
  })

  try {
    return await Promise.race([work, timeout])
  } finally {
    window.clearTimeout(timer)
  }
}

interface UseRealtimeConversationArgs {
  sessionId: string | null
  enabled: boolean
  failureLabel: string
  /** Current transcript of this composer's chat. */
  messages: () => readonly ReplyMessage[]
  /** True while an agent turn is in flight. */
  busy: () => boolean
  /** Mark a reply as already voiced, so read-aloud never speaks it twice. */
  markSpoken: (id: string) => void
  onFatalError: () => void
  onInterrupt?: () => Promise<void> | void
  onStopWord?: () => void
  onSubmit: (text: string) => Promise<void> | void
}

const STATUS: Record<RealtimeVoiceStatus, ConversationStatus> = {
  connecting: 'transcribing',
  listening: 'listening',
  speaking: 'speaking',
  thinking: 'thinking'
}

/**
 * Live voice for the composer: the same conversation surface as the classic
 * loop (`status`, `muted`, `end`, …), backed by a Live session — OpenAI
 * Realtime or Gemini Live, whichever `voice.realtime.provider` names. A
 * spoken request that needs the agent runs as a normal turn in this chat, so
 * it stays in the transcript like any typed one.
 */
export function useRealtimeConversation({
  busy,
  sessionId,
  enabled,
  failureLabel,
  markSpoken,
  messages,
  onFatalError,
  onInterrupt,
  onStopWord,
  onSubmit
}: UseRealtimeConversationArgs) {
  const [status, setStatus] = useState<ConversationStatus>('idle')
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  const [level, setLevel] = useState(0)
  const [workProgress, setWorkProgress] = useState<string | null>(null)
  const sessionRef = useRef<null | RealtimeVoiceSession>(null)
  const lastClearedFor = useRef<{ value: string | null }>({ value: sessionId })
  const args = useRef({ busy, failureLabel, markSpoken, messages, onFatalError, onSubmit, onInterrupt, onStopWord })
  args.current = { busy, failureLabel, markSpoken, messages, onFatalError, onSubmit, onInterrupt, onStopWord }

  const announcements = useRef(
    new VoiceReportQueue(
      text =>
        notify({
          kind: 'info',
          title: 'Raport współpracownika — głos nie odpowiedział',
          message: text
        }),
      text => sessionRef.current?.notify?.(text) ?? false
    )
  )

  const assignedTasks = useRef(new Set<string>())
  const currentSession = useRef(sessionId)
  // Exactly one foreground turn owns the chat reply. Creating a new chat assigns
  // its first id without changing ownership. Switching away detaches the listener.
  const pending = useRef<symbol | null>(null)

  if (currentSession.current !== null && currentSession.current !== sessionId) {
    pending.current = null
  }

  currentSession.current = sessionId

  const { locale } = useI18n()
  const lang = useRef<'en' | 'pl'>('pl')
  lang.current = locale === 'pl' ? 'pl' : 'en'

  const localProgress = useCallback(
    () =>
      describeWorkProgress({
        busy: args.current.busy(),
        pending: Boolean(pending.current),
        messages: args.current.messages(),
        workers: $subagentsBySession.get()[currentSession.current || ''] || [],
        lang: lang.current
      }),
    []
  )

  const deskTools = useMemo(
    () =>
      createDeskTools({
        localProgress,
        onAssigned: (id, owner) => {
          if (owner === currentSession.current) {
            assignedTasks.current.add(id)
          }
        },
        capture: canCaptureScreen() ? captureScreenDataUrl : undefined,
        lang: () => lang.current,
        onLook: () =>
          notify({
            kind: 'info',
            message:
              lang.current === 'pl'
                ? 'Robię jedno zdjęcie ekranu, bo o to poprosiłeś.'
                : 'Taking one picture of the screen because you asked.',
            title: lang.current === 'pl' ? 'Czesiek patrzy na ekran' : 'Czesiek is looking at the screen'
          }),
        sessionId: () => currentSession.current
      }),
    [localProgress]
  )

  // Reads the board on a timer; what finished goes to the announcement queue.
  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    return startDeskWatcher({
      assigned: () => assignedTasks.current,
      fetchDesk: getVoiceDesk,
      lang: () => lang.current,
      onActivity: items => {
        setWorkProgress([localProgress(), describeDeskActivity(items, lang.current)].filter(Boolean).join('\n') || null)
      },
      push: (text, progress) => {
        if (!progress || !announcements.current.pending) {
          announcements.current.push(text, undefined, progress)
        }
      },
      sessionId: () => currentSession.current
    })
  }, [enabled, localProgress])

  useEffect(() => {
    const prev = lastClearedFor.current.value
    lastClearedFor.current.value = sessionId
    const claimed = prev === null && sessionId !== null

    if (!claimed && prev !== sessionId) {
      announcements.current.clear()
      assignedTasks.current.clear()
    }

    if (!enabled) {
      return
    }

    const known = new Map(($subagentsBySession.get()[sessionId || ''] || []).map(item => [item.id, item.status]))

    return $subagentsBySession.subscribe(all => {
      for (const item of all[sessionId || ''] || []) {
        const before = known.get(item.id)
        known.set(item.id, item.status)

        if (before !== item.status && ['completed', 'failed', 'interrupted'].includes(item.status)) {
          announcements.current.push(
            `Zadanie: ${item.goal}. Stan potwierdzony przez backend: ${item.status}. ${item.summary || 'Brak raportu wyniku — nie potwierdzaj sukcesu.'}`
          )
        }
      }
    })
  }, [enabled, sessionId])

  const shortcut = useCallback(
    (request: string) => {
      const command = liveShortcut(request, $voiceStopPhrase.get())

      if (command === 'progress') {
        const current = localProgress()

        return current ? Promise.resolve(current) : deskTools('work_status', {})
      }

      if (command === 'status') {
        return deskTools('work_status', {})
      }

      if (command === 'end_call' || command === 'stop_speech') {
        // Only a final *user transcript* can close the call, never generated tool arguments.
        return Promise.resolve(lang.current === 'pl' ? 'Bez zmian w zadaniach.' : 'Tasks unchanged.')
      }

      if (command !== 'cancel_task' && command !== 'steer') {
        return null
      }

      const sid = currentSession.current

      const live = ($subagentsBySession.get()[sid || ''] || []).filter(
        item => item.status === 'running' || item.status === 'queued'
      )

      const stop = command === 'cancel_task'

      if (!sid || !live.length) {
        if (!stop) {
          return null
        }

        if ((args.current.busy() || pending.current) && args.current.onInterrupt) {
          return Promise.resolve(args.current.onInterrupt()).then(
            () => 'Wysłano prośbę o zatrzymanie bieżącego zadania. Poczekaj na potwierdzenie stanu w rozmowie.'
          )
        }

        return Promise.resolve(
          lang.current === 'pl'
            ? 'Nie widzę zadania do zatrzymania w tej rozmowie.'
            : 'No task to stop in this conversation.'
        )
      }

      return Promise.allSettled(
        live.map(item =>
          requestForOwnedSession<{ found?: boolean; status?: string }>(
            sid,
            async () => {
              throw new Error('Brak połączenia z sesją')
            },
            `subagent.${stop ? 'interrupt' : 'steer'}`,
            { session_id: sid, subagent_id: item.id, ...(stop ? {} : { text: request }) }
          )
        )
      ).then(results => {
        const accepted = results.filter(
          result => result.status === 'fulfilled' && (stop ? result.value.found : result.value.status === 'queued')
        ).length

        if (!accepted) {
          return 'Nie udało się przekazać polecenia. Sprawdź stan zadania w rozmowie.'
        }

        return `Backend przyjął polecenie dla ${accepted} z ${live.length} współpracowników. ${stop ? 'Teraz poczekaj na potwierdzenie zatrzymania.' : 'Zmiana została przekazana.'}`
      })
    },
    [deskTools, localProgress]
  )

  const submit = useCallback(
    async (request: string, mode: 'ask' | 'delegate') => {
      const immediate = shortcut(request)

      if (immediate) {
        return immediate
      }

      if (args.current.busy() || pending.current) {
        return deskTools('assign_work', { title: request.slice(0, 120), details: request })
      }

      const owner = Symbol()
      pending.current = owner

      const current = () => {
        if (pending.current !== owner) {
          throw new Error('Conversation changed')
        }

        return args.current
      }

      const release = () => {
        if (pending.current === owner) {
          pending.current = null
        }
      }

      const answer = withDeadline<AgentReply>(
        submitAndAwaitReply(
          { busy: () => current().busy(), messages: () => current().messages() },
          () => current().onSubmit(request),
          ASK_TIMEOUT_MS
        ),
        ASK_TIMEOUT_MS,
        { id: null, reason: 'timeout' }
      )

      if (mode === 'ask') {
        let inline: AgentReply | null

        try {
          inline = await withDeadline<AgentReply | null>(answer, ASK_INLINE_BUDGET_MS, null)
        } catch (error) {
          release()
          throw error
        }

        if (pending.current !== owner) {
          return 'Rozmowa została zmieniona.'
        }

        if (inline) {
          release()

          if (inline.id === null) {
            return 'Hermes nie zwrócił odpowiedzi.'
          }

          args.current.markSpoken(inline.id)

          return inline.text
        }
      }

      // Slow questions and explicitly delegated work share one reporting path.
      void answer
        .then(reply => {
          if (pending.current !== owner) {
            return
          }

          if (reply.id !== null) {
            const id = reply.id
            announcements.current.push(reply.text.slice(0, 3000), () => args.current.markSpoken(id))
          } else {
            announcements.current.push(
              mode === 'ask' && reply.reason === 'timeout'
                ? 'Hermes nie zakończył tego w wyznaczonym czasie. Nie mam potwierdzonego wyniku i nie potwierdzam sukcesu.'
                : 'Nie otrzymałem jeszcze potwierdzonego wyniku. Sprawdź stan zadania w rozmowie.'
            )
          }
        })
        .catch(() => {
          if (pending.current === owner) {
            announcements.current.push('Nie udało się dokończyć tego zadania. Sprawdź połączenie i rozmowę tekstową.')
          }
        })
        .finally(release)

      return mode === 'ask'
        ? 'Sprawdzam. Powiem, jak będę wiedział.'
        : 'Przekazuję zadanie do wykonania i powiem, gdy pojawi się wynik.'
    },
    [deskTools, shortcut]
  )

  useEffect(() => {
    if (!enabled) {
      return
    }

    const timer = window.setInterval(() => {
      announcements.current.drain(text => sessionRef.current?.notify?.(text) ?? false, Date.now())
    }, ANNOUNCEMENT_DRAIN_MS)

    return () => window.clearInterval(timer)
  }, [enabled])

  const end = useCallback(async () => {
    // Stop observing results from this call. Hermes itself keeps working.
    pending.current = null
    setWorkProgress(null)
    announcements.current.clear()
    sessionRef.current?.stop()
    sessionRef.current = null
    $speakerMuted.set(false)
    mutedRef.current = false
    setMuted(false)
    setStatus('idle')
    setLevel(0)
  }, [])

  useEffect(() => $speakerMuted.subscribe(muted => sessionRef.current?.setSpeakerMuted?.(muted)), [])

  useEffect(() => {
    if (!enabled) {
      return
    }

    const timer = window.setInterval(() => {
      if (!announcements.current.pending && !$speakerMuted.get()) {
        const progress = localProgress()

        if (progress) {
          announcements.current.push(progress, undefined, true)
        }
      }
    }, 15_000)

    return () => window.clearInterval(timer)
  }, [enabled, localProgress])

  // eslint-disable-next-line no-restricted-syntax -- session lifecycle (open/close a WebRTC call), not an atom mirror
  useEffect(() => {
    if (!enabled) {
      void end()

      return undefined
    }

    let cancelled = false

    void startLiveVoice(
      {
        onAsk: request => submit(request, 'ask'),
        onDelegate: request => submit(request, 'delegate'),
        onTool: deskTools,
        onReportSpoken: report => announcements.current.spoken(report),
        onTranscript: (role, text) => {
          if (cancelled || role !== 'user') {
            return
          }

          if (liveShortcut(text, $voiceStopPhrase.get()) === 'end_call') {
            args.current.onStopWord?.()
          } else if (isJarvisMusicPhrase(text)) {
            startJarvisIntroMusic(true)
          }
        },
        onError: message => {
          notifyError(new Error(message), args.current.failureLabel)
          args.current.onFatalError()
        },
        // Quantized: the meter needs ~32 steps, not a re-render per sample.
        onLevel: next => {
          setLevel(Math.round(next * 32) / 32)
        },
        onStatus: next => {
          setStatus(STATUS[next])
        }
      },
      { createSession: () => createRealtimeVoiceSession({ screen: canCaptureScreen() }) }
    ).then(
      session => {
        if (cancelled) {
          session.stop()
        } else {
          sessionRef.current = session
          session.setMuted(mutedRef.current)
          session.setSpeakerMuted?.($speakerMuted.get())
        }
      },
      error => {
        if (!cancelled) {
          notifyError(error, args.current.failureLabel)
          setStatus('idle')
          args.current.onFatalError()
        }
      }
    )

    return () => {
      cancelled = true
      void end()
    }
  }, [deskTools, enabled, end, submit])

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    sessionRef.current?.setMuted(next)
    setMuted(next)
  }, [])

  // Turn detection is server-side: there is no local "end my turn" to force.
  const stopTurn = useCallback(() => undefined, [])
  const start = useCallback(async () => undefined, [])

  return { end, level, muted, start, status, stopTurn, toggleMute, workProgress }
}
