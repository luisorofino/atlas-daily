import type { Ranking } from './daily'
import { language } from './languages'
import { answerKey, isSameName, looksTheSame } from './typed'
import type { Place } from './usePlaces'

// What the backend sends. The same names are in backend/app/quizzes.py and recipes.py.
export type Recipe = {
  categories: string[]
  regions: string[]
  // The right answers chosen by hand, instead of everything else.
  picked: string[] | null
  words: { field: 'name' | 'capital'; how: 'starts' | 'contains'; text: string } | null
  cut: { by: 'population' | 'area'; order: 'most' | 'least'; count: number } | null
  answer: 'name' | 'capital'
  clue: string
}

export type Best = { found: number; seconds: number }

export type Quiz = {
  slug: string
  title: string
  language?: string
  seconds: number
  answers: number
  answer: Recipe['answer']
  clue: string
  author: string | null
  is_public: boolean
  mine: boolean
  can_delete: boolean
  best: Best | null
  // When you last played it, if you have an account, and how often everybody has.
  last_played: string | null
  plays: number
}

export type QuizDetail = Quiz & { recipe: Recipe; codes: string[] }

export type Finished = {
  counted: boolean
  found: number
  seconds: number
  record: boolean
  best: Best | null
}

export type QuizRanking = Pick<Ranking, 'players' | 'rows'>

/** With these clues you see one place at a time. With the others, all of them at once. */
export const isOneByOne = (clue: string) => ['flag', 'shape', 'capital'].includes(clue)

/** The few that you played last, the newest first. */
export const recentlyPlayed = (quizzes: Quiz[], most: number) =>
  quizzes
    .filter((quiz) => quiz.last_played)
    .sort((a, b) => Date.parse(b.last_played!) - Date.parse(a.last_played!))
    .slice(0, most)

/** The few that everybody has played most, of all time. */
export const mostPlayed = (quizzes: Quiz[], most: number) =>
  quizzes
    .filter((quiz) => quiz.is_public && quiz.plays > 0)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, most)

type Asked = Pick<Quiz, 'answer' | 'clue'>

/** Everything that counts as the answer for a place. */
const answersOf = (place: Place, answer: Quiz['answer']) =>
  answer === 'name'
    ? [place.name, ...place.name_shortcuts]
    : [...place.capitals, ...place.capital_shortcuts]

/** The answer in its proper spelling. */
export const properAnswer = (place: Place, answer: Quiz['answer']) =>
  answer === 'name' ? place.name : place.capitals.join(', ')

const isRight = (place: Place, text: string, answer: Quiz['answer']) =>
  answersOf(place, answer).some((proper) => isSameName(text, proper))

/** One place at a time: whether the text names it, or another one with the same flag. */
export function isRightFor(place: Place, text: string, quiz: Asked, places: Place[]) {
  if (!answerKey(text)) return false
  if (isRight(place, text, quiz.answer)) return true
  return (
    quiz.clue === 'flag' &&
    places.some((other) => looksTheSame(other, place) && isRight(other, text, quiz.answer))
  )
}

/**
 * All at once: the places that the text names. One text can name several, such as two
 * capitals with the same name.
 */
export function named(text: string, places: Place[], answer: Quiz['answer']): Place[] {
  return answerKey(text) ? places.filter((place) => isRight(place, text, answer)) : []
}

/** Whether the text could be the start of a longer answer: "Niger" of "Nigeria". */
export function mayGoOn(text: string, places: Place[], answer: Quiz['answer']): boolean {
  const key = answerKey(text)
  return places.some((place) =>
    answersOf(place, answer).some((proper) => {
      const whole = answerKey(proper)
      return whole.length > key.length && whole.startsWith(key)
    }),
  )
}

/** The figure that puts them in order, such as "1.45 billion", when that is the quiz. */
export function figure(place: Place, cut: Recipe['cut']): string {
  const { locale } = language()
  if (cut?.by === 'population') return formatPopulation(place.population!, locale)
  if (cut?.by === 'area') return formatArea(place.area!, locale)
  return ''
}

// The figures aren't exact, so don't make them look like it: 48.8 million, 368,000.
export const formatPopulation = (people: number, locale: string) =>
  people.toLocaleString(locale, {
    notation: people < 1_000_000 ? 'standard' : 'compact',
    compactDisplay: 'long',
    maximumSignificantDigits: 3,
  })

export const formatArea = (area: number, locale: string) =>
  `${area.toLocaleString(locale, { maximumFractionDigits: area < 10 ? 2 : 0 })} km²`
