import { expect, test } from 'vitest'
import { place } from './testPlaces'
import { answerKey, judge } from './typed'

const country = (name: string, capitals: string[], extra = {}) =>
  place(name, 'sovereign', 'Europe', capitals, extra)

const malaysia = country('Malaysia', ['Kuala Lumpur', 'Putrajaya'], {
  capital_shortcuts: ['KL'],
})
const usa = country('United States', ['Washington, D.C.'], { name_shortcuts: ['USA'] })
const niger = country('Niger', ['Niamey'])
const nigeria = country('Nigeria', ['Abuja'])
const chad = country('Chad', ["N'Djamena"], { code: 'TD' })
const romania = country('Romania', ['Bucharest'], { code: 'RO' })
const france = country('France', ['Paris'])
const reunion = country('Réunion', ['Saint-Denis'], { flag: 'france', ask_flag: false })
const places = [malaysia, usa, niger, nigeria, chad, romania, france, reunion]

const flag = (of: typeof usa, text: string) =>
  judge({ kind: 'flag', place: of }, text, places)
const capital = (of: typeof usa, text: string) =>
  judge({ kind: 'capital', place: of }, text, places)

test.each([
  ['kualalumpur', 'Kuala Lumpur'],
  ['  KUALA   lumpur ', 'Kuala Lumpur'],
  ['chisinau', 'Chișinău'],
  ['ndjamena', "N'Djamena"],
  ['N’Djamena', "N'Djamena"], // the apostrophe phones type
  ['port au prince', 'Port-au-Prince'],
  ['st kitts & nevis', 'Saint Kitts and Nevis'],
  ['stkittsandnevis', 'Saint Kitts and Nevis'],
  ['Saint Johns', "St. John's"],
  ['the bahamas', 'Bahamas'],
])('"%s" is the same answer as "%s"', (typed, proper) => {
  expect(answerKey(typed)).toBe(answerKey(proper))
})

test('spelling has to be exact', () => {
  expect(capital(malaysia, 'Kuala Lumpr').right).toBe(false)
  expect(flag(nigeria, 'Niger').right).toBe(false)
  expect(flag(nigeria, '').right).toBe(false)
})

test('shortcuts count, but only for their own kind of question', () => {
  expect(flag(usa, 'usa')).toEqual({ text: 'usa', right: true, accepted: 'United States' })
  expect(capital(malaysia, 'kl').accepted).toBe('Kuala Lumpur')
  expect(flag(malaysia, 'kl').right).toBe(false)
})

test('any of the capitals counts', () => {
  expect(capital(malaysia, 'putrajaya').accepted).toBe('Putrajaya')
})

test('either of two flags that look the same counts, and says which it was', () => {
  expect(flag(chad, 'romania')).toMatchObject({
    right: true,
    accepted: 'Chad',
    twin: 'Romania',
  })
  expect(flag(france, 'reunion').twin).toBe('Réunion')
  expect(flag(chad, 'France').right).toBe(false)
  expect(capital(chad, 'Bucharest').right).toBe(false)
})

test('two places with the same flag still have different shapes', () => {
  const shape = (text: string) => judge({ kind: 'shape', place: chad }, text, places)
  expect(shape('romania').right).toBe(false)
  expect(shape('chad')).toMatchObject({ right: true, accepted: 'Chad' })
})
