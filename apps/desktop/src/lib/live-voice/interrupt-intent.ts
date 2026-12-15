import type { InterruptIntent } from './types'

/**
 * Classify a short user utterance that arrives while Jarvis is busy.
 * Returns null for a normal request. Interrupt ≠ cancel: "stop" silences the
 * voice, "anuluj" cancels the task, "nie, jednak X" corrects it.
 */
const CANCEL =
  /^(?:(?:anuluj|przerwij|zatrzymaj) (?:bieżące |biezace |to )?zadanie|anuluj|(?:cancel|stop) (?:the |this |current )?task|cancel(?: it| that)?|abort)[.!]?$/i

const CORRECT =
  /^(nie[,.]?\s+(jednak|lepiej|raczej)\b|nie\s+\S+[,.]\s+tylko\b|nie\s+\S+[,.]\s+\S+|no[,.]?\s+(actually|instead|make it)\b|actually[,]?\s)/i

const STOP_TURN = /^(poczekaj|czekaj|wait|hold on|chwila)\b/i
const STOP_SPEECH = /^(stop|cicho|dość|dosc|zamilcz|be quiet|shut up|enough)[.!]?$/i

/** Only whole requests are shortcuts. A tool call alone must never hang up the microphone. */
export function liveShortcut(request: string, stopPhrase: string | null) {
  const raw = request
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.!…]+$/, '')
    .trim()

  const phrase = raw
    .replace(/^(?:czesiek|cześku|czesku|hey czesiek|hej czesiek),? /, '')
    .replace(/^(?:proszę|prosze|please),? |,? (?:proszę|prosze|please)$/g, '')

  if (stopPhrase && (phrase === stopPhrase.toLowerCase() || raw === stopPhrase.toLowerCase())) {
    return 'end_call'
  }

  if (/^(?:co (?:teraz )?robisz|jak idzie|jak ci idzie|what are you doing)\??$/.test(phrase)) {
    return 'progress'
  }

  if (/^(?:status(?: zadań| zadan| pracy)?|work status|task status)\??$/.test(phrase)) {
    return 'status'
  }

  const intent = classifyInterrupt(phrase)

  if (intent === 'cancel_task' || intent === 'stop_speech') {
    return intent
  }

  if (/^(?:zmień|zmien|popraw|doprecyzuj) (?:polecenie|zadanie|instrukcję|instrukcje)[:,]? .+/.test(phrase)) {
    return 'steer'
  }

  return null
}

export function classifyInterrupt(utterance: string): InterruptIntent | null {
  const text = utterance.trim()

  if (!text) {
    return null
  }

  if (CANCEL.test(text)) {
    return 'cancel_task'
  }

  if (STOP_SPEECH.test(text)) {
    return 'stop_speech'
  }

  if (STOP_TURN.test(text)) {
    return 'stop_turn'
  }

  if (CORRECT.test(text)) {
    return 'correct'
  }

  return null
}

/** A result belongs on screen/in speech only if it answers the task's current revision. */
export function isCurrentRevision(current: { revision: number } | undefined, resultRevision: number): boolean {
  return current !== undefined && current.revision === resultRevision
}
