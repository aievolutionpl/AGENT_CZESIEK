import { describe, expect, it } from 'vitest'

import { classifyInterrupt, isCurrentRevision, liveShortcut } from './interrupt-intent'

describe('liveShortcut', () => {
  it('respects a custom or disabled hang-up phrase', () => {
    expect(liveShortcut('Cześku, kończymy!', 'kończymy')).toBe('end_call')
    expect(liveShortcut('Kończymy.', null)).toBeNull()
    expect(liveShortcut('Stop.', null)).toBe('stop_speech')
  })

  it('keeps unrelated commands out of task control', () => {
    for (const words of [
      'Anuluj rezerwację',
      'Zatrzymaj zadanie po zakończeniu pobierania',
      'Zmień tło',
      'Stop the music',
      'Nie przerywaj zadania'
    ]) {
      expect(liveShortcut(words, 'stop')).toBeNull()
    }
  })
})

describe('classifyInterrupt', () => {
  it.each([
    ['Stop.', 'stop_speech'],
    ['cicho', 'stop_speech'],
    ['Anuluj', 'cancel_task'],
    ['cancel the task', 'cancel_task'],
    ['Nie Chrome, Edge.', 'correct'],
    ['nie, jednak Figma', 'correct'],
    ['no, actually open Safari', 'correct'],
    ['Poczekaj', 'stop_turn'],
    ['Otwórz Chrome', null],
    ['Stop the music in Spotify', null]
  ] as const)('%s -> %s', (utterance, intent) => {
    expect(classifyInterrupt(utterance)).toBe(intent)
  })
})

describe('isCurrentRevision', () => {
  it('drops results from a superseded revision', () => {
    expect(isCurrentRevision({ revision: 2 }, 1)).toBe(false)
    expect(isCurrentRevision({ revision: 2 }, 2)).toBe(true)
    expect(isCurrentRevision(undefined, 1)).toBe(false)
  })
})
