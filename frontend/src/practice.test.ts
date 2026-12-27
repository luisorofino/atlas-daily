import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  availablePlaces,
  chosenPlaces,
  defaultChoice,
  loadChoice,
  possibleQuestions,
  saveChoice,
  type Choice,
} from './practice'
import { place } from './testPlaces'

const places = [
  place('Spain', 'sovereign', 'Europe', ['Madrid']),
  place('Kuwait', 'sovereign', 'Asia', ['Kuwait City'], { ask_capital: false }),
  place('Réunion', 'dependency', 'Africa', ['Saint-Denis'], { ask_flag: false }),
  place('Kosovo', 'unrecognised', 'Europe', ['Pristina']),
]

const choose = (part: Partial<Choice>): Choice => ({ ...defaultChoice, ...part })
const names = (list: { name: string }[]) => list.map((item) => item.name)
const asked = (choice: Choice) =>
  possibleQuestions(places, choice).map((q) => `${q.kind} ${q.place.name}`)

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('each category of places can be switched on and off', () => {
  expect(names(availablePlaces(places, defaultChoice))).toEqual(['Spain', 'Kuwait'])
  const all = choose({ dependencies: true, unrecognised: true })
  expect(availablePlaces(places, all)).toEqual(places)
  expect(names(availablePlaces(places, { ...all, countries: false }))).toEqual([
    'Réunion',
    'Kosovo',
  ])
  expect(availablePlaces(places, choose({ countries: false }))).toEqual([])
})

test('by region leaves out the skipped regions and keeps the hand picks apart', () => {
  const choice = choose({ skippedRegions: ['Europe'], picked: ['Spain'] })
  expect(names(chosenPlaces(places, choice))).toEqual(['Kuwait'])
})

test('by hand takes the picked places whose category is on, ignoring unknown codes', () => {
  const choice = choose({ mode: 'hand', picked: ['Spain', 'Kosovo', 'Atlantis'] })
  expect(names(chosenPlaces(places, choice))).toEqual(['Spain'])
  expect(names(chosenPlaces(places, { ...choice, unrecognised: true }))).toEqual([
    'Spain',
    'Kosovo',
  ])
})

test('only asks what a place allows and what was ticked', () => {
  expect(asked(choose({ dependencies: true }))).toEqual([
    'flag Spain',
    'capital Spain',
    'flag Kuwait',
    'capital Réunion',
  ])
  expect(asked(choose({ capitals: false }))).toEqual(['flag Spain', 'flag Kuwait'])
  expect(asked(choose({ flags: false }))).toEqual(['capital Spain'])
  expect(asked(choose({ flags: false, capitals: false }))).toEqual([])
  const shapes = choose({ flags: false, capitals: false, shapes: true })
  expect(asked(shapes)).toEqual(['shape Spain', 'shape Kuwait'])
  const tiny = [place('Nauru', 'sovereign', 'Oceania', [], { shape: null })]
  expect(possibleQuestions(tiny, shapes)).toEqual([])
  // Everything can be found on the map, even without a flag or capital to ask about.
  const map = choose({ flags: false, capitals: false, map: true, dependencies: true })
  expect(asked(map)).toEqual(['map Spain', 'map Kuwait', 'map Réunion'])
})

test('a saved choice comes back', () => {
  const choice = choose({ countries: false, flags: false, mode: 'hand', picked: ['Spain'] })
  saveChoice(choice)
  expect(loadChoice()).toEqual(choice)
})

test.each(['not json', 'null', '7', '"text"', '[]', '{}'])(
  'stored %s gives the defaults',
  (stored) => {
    localStorage.setItem('atlas-daily.practice.v1', stored)
    expect(loadChoice()).toEqual(defaultChoice)
  },
)

test('keeps the good parts of partly damaged data', () => {
  localStorage.setItem(
    'atlas-daily.practice.v1',
    JSON.stringify({
      flags: false,
      capitals: 'no',
      mode: 'x',
      picked: ['Spain', 3],
      answerWith: 'text',
    }),
  )
  expect(loadChoice()).toEqual(choose({ flags: false, picked: ['Spain'], answerWith: 'text' }))
})

test.each([
  [20, 20],
  ['all', 'all'],
  [15, 15],
  ['20', 10],
  [0, 10],
  [2.5, 10],
])('a stored number of questions %s is read as %s', (stored, read) => {
  localStorage.setItem('atlas-daily.practice.v1', JSON.stringify({ howMany: stored }))
  expect(loadChoice().howMany).toBe(read)
})

test('storage that throws is not a problem', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

  expect(loadChoice()).toEqual(defaultChoice)
  expect(() => saveChoice(defaultChoice)).not.toThrow()
})
