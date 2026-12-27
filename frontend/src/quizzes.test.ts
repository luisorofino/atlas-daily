import { afterEach, expect, test } from 'vitest'
import { setCurrentLanguage } from './languages'
import { isRightFor, mayGoOn, named } from './quizzes'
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

test('an answer can be the start of another one', () => {
  expect(mayGoOn('niger', [nigeria], 'name')).toBe(true)
  expect(mayGoOn('niger', [guyana], 'name')).toBe(false)
  expect(mayGoOn('nigeria', [niger], 'name')).toBe(false)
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
