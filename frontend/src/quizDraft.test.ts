import { expect, test } from 'vitest'
import { draftOf, isAnotherQuiz, newDraft, recipeOf, REGIONS, suggestedSeconds } from './quizDraft'
import type { QuizDetail } from './quizzes'

const saved = (recipe: Partial<QuizDetail['recipe']>): QuizDetail => ({
  slug: 'x',
  title: 'Mine',
  seconds: 90,
  answers: 1,
  answer: 'name',
  clue: 'list',
  difficulty: 'hard',
  author: 'Ana',
  is_public: true,
  mine: true,
  can_delete: true,
  best: null,
  last_played: null,
  plays: 0,
  codes: [],
  recipe: {
    categories: ['sovereign'],
    regions: [],
    picked: null,
    words: null,
    cut: null,
    answer: 'name',
    clue: 'list',
    ...recipe,
  },
})

test('a new quiz has every country', () => {
  expect(recipeOf(newDraft())).toEqual(saved({}).recipe)
})

test.each([
  {},
  { regions: ['Africa', 'Asia'], categories: ['sovereign', 'unrecognised'] },
  { words: { field: 'capital', how: 'contains', text: 'san' } as const },
  { cut: { by: 'area', order: 'least', count: 7 } as const, clue: 'map' },
  { categories: [], picked: ['ES', 'PE'], answer: 'capital' as const },
])('opening a saved quiz and saving it changes nothing: %o', (part) => {
  const quiz = saved(part)
  expect(recipeOf(draftOf(quiz))).toEqual(quiz.recipe)
  expect(isAnotherQuiz(quiz, draftOf(quiz))).toBe(false)
})

test('only another title or who can see it keep the high scores', () => {
  const quiz = saved({ picked: ['ES', 'PE'], categories: [] })
  const draft = draftOf(quiz)
  expect(isAnotherQuiz(quiz, { ...draft, title: 'New', isPublic: false })).toBe(false)
  expect(isAnotherQuiz(quiz, { ...draft, picked: ['PE', 'ES'] })).toBe(false)
  expect(isAnotherQuiz(quiz, { ...draft, picked: ['PE'] })).toBe(true)
  expect(isAnotherQuiz(quiz, { ...draft, seconds: 120 })).toBe(true)
  expect(isAnotherQuiz(quiz, { ...draft, clue: 'map' })).toBe(true)
})

test('nothing ticked is no recipe, instead of everything', () => {
  expect(recipeOf({ ...newDraft(), regions: [] })).toBeUndefined()
  expect(recipeOf({ ...newDraft(), categories: [] })).toBeUndefined()
  expect(recipeOf({ ...newDraft(), byHand: true })).toBeUndefined()
  expect(recipeOf({ ...newDraft(), regions: REGIONS })?.regions).toEqual([])
})

test('the suggested time grows with the answers, within the limits', () => {
  expect([1, 20, 54, 252, 2000].map(suggestedSeconds)).toEqual([60, 120, 270, 1260, 3600])
})
