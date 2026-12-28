import { afterEach, expect, test } from 'vitest'
import { setCurrentLanguage } from './languages'
import { isRestOf, isRightFor, named, namedNow, NOTHING_TAKEN } from './quizzes'
import { place } from './testPlaces'

afterEach(() => setCurrentLanguage('en'))

const niger = place('Niger', 'sovereign', 'Africa', ['Niamey'])
const nigeria = place('Nigeria', 'sovereign', 'Africa', ['Abuja'])
const guyana = place('Guyana', 'sovereign', 'Americas', ['Georgetown'])
const cayman = place('Cayman Islands', 'dependency', 'Americas', ['Georgetown'])
const all = [niger, nigeria, guyana, cayman]

test('a text names a place, and sometimes several', () => {
  expect(named('NIGER', all, 'name')).toEqual([niger])
  expect(named('nige', all, 'name')).toEqual([])
  expect(named(' ', all, 'name')).toEqual([])
  expect(named('george town', all, 'capital')).toEqual([guyana, cayman])
})

test('after an answer that is the start of another one, you can go on typing', () => {
  const last = { text: 'Niger', places: [niger] }
  expect(namedNow('ia', last, [nigeria, guyana], 'name')).toEqual([nigeria])
  expect(namedNow('guyana', last, [nigeria, guyana], 'name')).toEqual([guyana])
  expect(namedNow('ia', NOTHING_TAKEN, [nigeria], 'name')).toEqual([])
  expect(namedNow(' ', last, all, 'name')).toEqual([])
})

test('the rest of a name that was already taken is recognised', () => {
  const trinidad = place('Trinidad and Tobago', 'sovereign', 'Americas', ['Port of Spain'])
  const last = { text: 'trinidad', places: [trinidad] }
  expect(isRestOf(last, ' and Toba', 'name')).toBe(false)
  expect(isRestOf(last, ' and Tobago', 'name')).toBe(true)
  expect(isRestOf(last, ' ', 'name')).toBe(false)
  expect(isRestOf(NOTHING_TAKEN, 'trinidad', 'name')).toBe(false)
})

test('one at a time, only the place on the screen counts, or one with the same flag', () => {
  const chad = place('Chad', 'sovereign', 'Africa', ["N'Djamena"], { flag: 'x' })
  const romania = place('Romania', 'sovereign', 'Europe', ['Bucharest'], { flag: 'x' })
  const places = [chad, romania, niger]
  const right = (text: string, clue: string) =>
    isRightFor(chad, text, { answer: 'name', clue }, places)
  expect(right('chad', 'flag')).toBe(true)
  expect(right('romania', 'flag')).toBe(true)
  expect(right('romania', 'shape')).toBe(false)
  expect(right('niger', 'flag')).toBe(false)
  expect(right('', 'flag')).toBe(false)
})
