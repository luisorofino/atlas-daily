import type { IconName } from './Icon'
import { texts } from './languages'

type Kind = { icon: IconName }

// How each kind of question looks. A new kind needs a line here, and its texts in the
// file of each language.
const KINDS: Record<string, Kind> = {
  flag: { icon: 'flag' },
  capital: { icon: 'capital' },
  map: { icon: 'pin' },
  shape: { icon: 'shape' },
}

/** Also works for a kind that the backend has and this page doesn't know yet. */
export const kindOf = (kind: string): Kind => KINDS[kind] ?? { icon: 'globe' }

/** The question, such as "What is the capital of Peru?". */
export const askKind = (kind: string, place: string) =>
  texts().kinds[kind]?.ask(place) ?? place

/** What comes before the answer in a list of results. */
export const aboutKind = (kind: string, place: string) =>
  texts().kinds[kind]?.about(place) ?? `${place}: `
