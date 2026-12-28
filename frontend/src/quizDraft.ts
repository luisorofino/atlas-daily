import type { Difficulty, Quiz, QuizDetail, Recipe } from './quizzes'

export const CATEGORIES = ['sovereign', 'dependency', 'unrecognised']
export const REGIONS = ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania']
export const CLUES = ['list', 'map', 'flag', 'shape', 'capital', 'none']
export const CUTS = ['population most', 'population least', 'area most', 'area least'] as const

const SHORTEST = 30
export const LONGEST = 3600
export const TIME_STEP = 30

/**
 * A quiz being made. It remembers more than its recipe does: switching to "by hand" and
 * back doesn't lose the regions that were ticked.
 */
export type Draft = {
  title: string
  isPublic: boolean
  difficulty: Difficulty
  answer: Quiz['answer']
  clue: string
  byHand: boolean
  picked: string[]
  categories: string[]
  regions: string[]
  words: { how: 'any' | 'starts' | 'contains'; field: 'name' | 'capital'; text: string }
  cut: 'all' | (typeof CUTS)[number]
  count: number
  // "auto" follows the number of answers until the author chooses a time.
  seconds: number | 'auto'
}

export const newDraft = (): Draft => ({
  title: '',
  isPublic: true,
  difficulty: 'medium',
  answer: 'name',
  clue: 'list',
  byHand: false,
  picked: [],
  categories: ['sovereign'],
  regions: REGIONS,
  words: { how: 'any', field: 'name', text: '' },
  cut: 'all',
  count: 20,
  seconds: 'auto',
})

/** To change a quiz that was saved before. */
export function draftOf({ title, is_public, seconds, difficulty, recipe }: QuizDetail): Draft {
  const empty = newDraft()
  const { words, cut, picked, categories, regions } = recipe
  return {
    ...empty,
    title,
    seconds,
    isPublic: is_public,
    difficulty,
    answer: recipe.answer,
    clue: recipe.clue,
    byHand: picked !== null,
    picked: picked ?? [],
    categories: picked ? empty.categories : categories,
    regions: regions.length > 0 ? regions : REGIONS,
    words: words ?? empty.words,
    cut: cut ? (`${cut.by} ${cut.order}` as Draft['cut']) : 'all',
    count: cut?.count ?? empty.count,
  }
}

/** The recipe for the backend, or nothing if no place can be in it. */
export function recipeOf(draft: Draft): Recipe | undefined {
  const { answer, clue, words, cut, count } = draft
  const base = { categories: [], regions: [], picked: null, words: null, cut: null }
  if (draft.byHand) {
    // Sorted, so that ticking in another order isn't a change.
    const picked = [...draft.picked].sort()
    return picked.length > 0 ? { ...base, picked, answer, clue } : undefined
  }
  if (draft.categories.length === 0 || draft.regions.length === 0) return undefined
  const [by, order] = cut.split(' ') as ['population' | 'area', 'most' | 'least']
  const text = words.text.trim()
  return {
    ...base,
    categories: CATEGORIES.filter((category) => draft.categories.includes(category)),
    // None means all of them, also the few places outside these five regions.
    regions:
      draft.regions.length === REGIONS.length
        ? []
        : REGIONS.filter((region) => draft.regions.includes(region)),
    words: words.how !== 'any' && text ? { field: words.field, how: words.how, text } : null,
    cut: cut === 'all' ? null : { by, order, count },
    answer,
    clue,
  }
}

/** About five seconds an answer, in half minutes. */
export function suggestedSeconds(answers: number): number {
  const steps = Math.ceil((answers * 5) / TIME_STEP)
  return Math.min(LONGEST, Math.max(2 * SHORTEST, steps * TIME_STEP))
}

export const secondsOf = (draft: Draft, answers: number) =>
  draft.seconds === 'auto' ? suggestedSeconds(answers) : draft.seconds

/** Whether saving would clear the high scores: it wouldn't be the same quiz any more. */
export function isAnotherQuiz(before: QuizDetail, draft: Draft): boolean {
  const same = (a?: Recipe, b?: Recipe) => JSON.stringify(a) === JSON.stringify(b)
  return (
    before.seconds !== draft.seconds || !same(recipeOf(draftOf(before)), recipeOf(draft))
  )
}
