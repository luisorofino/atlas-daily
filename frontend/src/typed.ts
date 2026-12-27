import type { Question } from './practice'
import type { Place } from './usePlaces'

export type Verdict = {
  // What the player gave; empty for "I don't know".
  text: string
  right: boolean
  // The proper spelling of what was accepted, such as "La Paz" for "lapaz".
  accepted?: string
  // Set when the player named another place whose flag looks the same.
  twin?: string
}

// Flags nobody can tell apart on a screen, by place code. ALIKE_FLAGS in questions.ts
// is longer: it also has flags that are only similar.
const SAME_FLAGS = [
  ['TD', 'RO'],
  ['ID', 'MC'],
]

/**
 * What is left of an answer when capital letters, accents, spaces and punctuation
 * don't matter: "Kuala Lumpur" gives "kualalumpur". Two answers with the same key are
 * the same answer. answer_key in data/build.py follows the same rules.
 */
export function answerKey(text: string): string {
  return text
    .replaceAll('&', ' and ')
    .normalize('NFD') // splits letters from their accents
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]/gu, '')
    .replace(/^the/, '')
    .replace(/^saint/, 'st')
}

const looksTheSame = (a: Place, b: Place) =>
  a.flag === b.flag ||
  SAME_FLAGS.some((codes) => codes.includes(a.code) && codes.includes(b.code))

/** Decides whether a typed answer is right. `places` is every place there is. */
export function judge({ kind, place }: Question, text: string, places: Place[]): Verdict {
  const key = answerKey(text)
  const matches = (other: string) => answerKey(other) === key

  if (kind === 'capital') {
    // Any of the capitals counts. The shortcuts are for the first one.
    const viaShortcut = place.capital_shortcuts.some(matches)
    const accepted =
      place.capitals.find(matches) ?? (viaShortcut ? place.capitals[0] : undefined)
    return { text, right: accepted !== undefined, accepted }
  }

  const isNamed = (other: Place) =>
    matches(other.name) || other.name_shortcuts.some(matches)
  if (isNamed(place)) return { text, right: true, accepted: place.name }

  const twin = places.find((other) => looksTheSame(other, place) && isNamed(other))
  return twin
    ? { text, right: true, accepted: place.name, twin: twin.name }
    : { text, right: false }
}
