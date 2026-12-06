/**
 * Display hints only; the active backend supplies the model IDs a user can actually pick.
 * Keys are maker-less, hyphenated IDs so one hint covers every route to the same model:
 * `anthropic/claude-opus-5.5` (OpenRouter, Nous), `claude-opus-5.5` and `claude-opus-5-5` (Anthropic).
 * Order is the recommendation order in the quick switcher.
 */
export const WORK_MODELS: Record<string, { pl: string; en: string }> = {
  'claude-opus-5-5': { pl: 'Złożone zadania', en: 'Complex tasks' },
  'claude-fable-5-2': { pl: 'Najtrudniejsze, długie zadania', en: 'Hardest long-running tasks' },
  'claude-sonnet-5-5': { pl: 'Kod i dokumenty', en: 'Code and documents' },
  'gpt-6-astra': { pl: 'Analiza i planowanie', en: 'Analysis and planning' },
  'gpt-5-6-sol': { pl: 'Praca i kodowanie', en: 'Work and coding' },
  'gemini-3-8-flash': { pl: 'Szybka analiza', en: 'Fast analysis' },
  'claude-haiku-5-5': { pl: 'Krótkie zadania', en: 'Short tasks' },
  'gpt-5-6-luna': { pl: 'Oszczędna praca', en: 'Economical work' }
}

/** `openai/gpt-5.6-sol` and `gpt-5-6-sol` share one key; unknown shapes return themselves. */
export function workModelKey(model: string): string {
  const bare = model.includes('/') ? model.slice(model.lastIndexOf('/') + 1) : model

  return bare.toLowerCase().replace(/(\d)\.(\d)/g, '$1-$2')
}

const ORDER = Object.keys(WORK_MODELS)

/** Recommendation rank of a model ID, or -1 when it is not one of the curated work models. */
export function workModelRank(model: string): number {
  return ORDER.indexOf(workModelKey(model))
}

export function workModelHint(model: string, locale: string): string | undefined {
  return WORK_MODELS[workModelKey(model)]?.[locale === 'pl' ? 'pl' : 'en']
}
