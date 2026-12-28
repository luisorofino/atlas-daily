import { currentLanguage } from './languages'
import type { Question } from './practice'
import similar from './similar.json'
import spelling from './spelling.json'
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

// From data/spelling.toml. The backend follows the same rules in spelling.py.
const rules = () =>
  (spelling as Record<string, { articles: string[]; and: string }>)[currentLanguage()]

/**
 * What is left of an answer when capital letters, accents, spaces and punctuation
 * don't matter: "Kuala Lumpur" gives "kualalumpur". Two answers with the same key are
 * the same answer. answer_key in data/build.py follows the same rules.
 */
export function answerKey(text: string): string {
  return text
    .replaceAll('&', ` ${rules().and} `)
    .normalize('NFD') // splits letters from their accents
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]/gu, '')
    .replace(/^the/, '')
    .replace(/^saint/, 'st')
}

/** The text itself, and what is left without each article it may start with. */
const withoutArticle = (text: string, gap: string) => [
  text,
  ...rules()
    .articles.map((article) => article + gap)
    .filter((start) => text.toLowerCase().startsWith(start))
    .map((start) => text.slice(start.length)),
]

/**
 * Whether what was typed is this name, with or without the article: "La Habana" is also
 * "Habana". In what is typed it may be stuck to the name. In a proper name it may not,
 * because "Laos" isn't "os".
 */
export function isSameName(typed: string, proper: string): boolean {
  const names = withoutArticle(proper, ' ').map(answerKey)
  return withoutArticle(answerKey(typed), '').some((key) => names.includes(key))
}

export const looksTheSame = (a: Place, b: Place) =>
  a.flag === b.flag ||
  similar.same_flags.some((codes) => codes.includes(a.code) && codes.includes(b.code))

/** Decides whether a typed answer is right. `places` is every place there is. */
export function judge({ kind, place }: Question, text: string, places: Place[]): Verdict {
  const matches = (other: string) => isSameName(text, other)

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

  const twin = kind === 'flag' && places.find((other) => looksTheSame(other, place) && isNamed(other))
  return twin
    ? { text, right: true, accepted: place.name, twin: twin.name }
    : { text, right: false }
}
