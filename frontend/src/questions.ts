import type { Question } from './practice'
import { answerKey } from './typed'
import type { Place } from './usePlaces'

// A function like Math.random. Passed in, so tests can repeat a round exactly.
export type Random = () => number

export type MultipleChoice = Question & {
  // Empty for a map question, where the whole map is the choice.
  options: string[]
  // The right one of the options.
  answer: string
}

// Flags too alike to tell apart, by place code.
const ALIKE_FLAGS = [
  ['TD', 'RO'],
  ['ID', 'MC', 'SG'],
  ['EG', 'IQ', 'YE'],
  ['AU', 'NZ', 'CK'],
  // The blue British flags.
  ['SH', 'AC', 'TC', 'AI', 'MS', 'PN', 'VG', 'NZ', 'AU'],
]

// Disputed: neither side's capital is offered as a wrong answer about the other.
const DISPUTED = [
  ['IL', 'PS'],
  ['CY', 'XNC'],
]

const together = (groups: string[][], a: Place, b: Place) =>
  groups.some((group) => group.includes(a.code) && group.includes(b.code))

export function shuffle<T>(items: T[], random: Random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Lower is a better wrong answer, because it is closer to the right one. */
function distance(a: Place, b: Place): number {
  if (a.region !== b.region) return 2
  return a.subregion === b.subregion ? 0 : 1
}

/**
 * The right answer and up to three wrong ones, in random order.
 * `pool` holds the places wrong answers may come from.
 */
export function withOptions(
  { kind, place }: Question,
  pool: Place[],
  random: Random,
): MultipleChoice {
  const textOf = (other: Place) => (kind === 'capital' ? other.capitals[0] : other.name)
  const answer = textOf(place)
  if (kind === 'map') return { kind, place, answer, options: [] }

  const allowed = pool.filter((other) => {
    if (other.code === place.code) return false
    if (kind === 'flag') {
      return other.flag !== place.flag && !together(ALIKE_FLAGS, place, other)
    }
    return other.ask_capital && !together(DISPUTED, place, other)
  })
  // Sorting keeps the shuffled order among places that are equally close.
  const closestFirst = shuffle(allowed, random).sort(
    (a, b) => distance(place, a) - distance(place, b),
  )

  // Texts that would read as right, or that are on the list already. Comparing keys
  // makes "George Town" the same as "Georgetown".
  const taken = new Set(
    (kind === 'flag' ? [answer] : place.capitals).map(answerKey),
  )
  const wrong: string[] = []
  for (const other of closestFirst) {
    if (wrong.length === 3) break
    const text = textOf(other)
    if (taken.has(answerKey(text))) continue
    taken.add(answerKey(text))
    wrong.push(text)
  }

  return { kind, place, answer, options: shuffle([answer, ...wrong], random) }
}

/** A round: the questions in random order, cut to length, each with its options. */
export function makeRound(
  questions: Question[],
  pool: Place[],
  howMany: number | 'all',
  random: Random,
): MultipleChoice[] {
  const shuffled = shuffle(questions, random)
  const chosen = howMany === 'all' ? shuffled : shuffled.slice(0, howMany)
  return chosen.map((question) => withOptions(question, pool, random))
}
