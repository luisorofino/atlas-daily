import type { IconName } from './Icon'

type Kind = {
  icon: IconName
  // What comes before the answer in a list of results.
  about: (place: string) => string
}

// How each kind of question looks. A new kind needs a line here, and its question in
// Question.tsx.
const KINDS: Record<string, Kind> = {
  flag: { icon: 'flag', about: () => 'This flag: ' },
  capital: { icon: 'capital', about: (place) => `Capital of ${place}: ` },
  map: { icon: 'pin', about: () => 'On the map: ' },
}

/** Also works for a kind that the backend has and this page doesn't know yet. */
export const kindOf = (kind: string): Kind =>
  KINDS[kind] ?? { icon: 'globe', about: (place) => `${place}: ` }
