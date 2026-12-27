import { expect, test } from 'vitest'
import type { Question } from './practice'
import { makeRound, withOptions, type Random } from './questions'
import { place } from './testPlaces'
import type { Place } from './usePlaces'

/** A repeatable stand-in for Math.random (the "mulberry32" generator). */
function seeded(seed: number): Random {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Extra = Partial<Place>
const country = (name: string, capital = `${name} City`, extra: Extra = {}) =>
  place(name, 'sovereign', 'Europe', [capital], extra)

/** The options over many random tries, to catch what only happens sometimes. */
function everOffered(kind: Question['kind'], answer: Place, pool: Place[]) {
  const seen = new Set<string>()
  for (let seed = 1; seed <= 100; seed++) {
    const { options } = withOptions({ kind, place: answer }, pool, seeded(seed))
    options.forEach((option) => seen.add(option))
  }
  return [...seen].sort()
}

test('four different options, with the right one in any position', () => {
  const pool = ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => country(name))
  const positions = new Set<number>()
  for (let seed = 1; seed <= 100; seed++) {
    const question = { kind: 'flag' as const, place: pool[0] }
    const { options, answer } = withOptions(question, pool, seeded(seed))
    expect(answer).toBe('A')
    expect(new Set(options).size).toBe(4)
    positions.add(options.indexOf('A'))
  }
  expect([...positions].sort()).toEqual([0, 1, 2, 3])
})

test('wrong options come from the subregion, then the region, then anywhere', () => {
  const at = (name: string, region: string, subregion: string) =>
    place(name, 'sovereign', region, [name], { subregion })
  const answer = at('Answer', 'Europe', 'North')
  const near = [at('N1', 'Europe', 'North'), at('N2', 'Europe', 'North')]
  const region = [at('S1', 'Europe', 'South')]
  const far = [at('F1', 'Asia', 'East'), at('F2', 'Asia', 'East')]

  const all = everOffered('flag', answer, [answer, ...far, ...region, ...near])
  expect(all).toEqual(['Answer', 'N1', 'N2', 'S1'])
  expect(everOffered('flag', answer, [answer, ...far, ...near])).toEqual([
    'Answer',
    'F1',
    'F2',
    'N1',
    'N2',
  ])
})

test('gives what it can when there are few places', () => {
  const [a, b] = [country('A'), country('B')]
  expect(everOffered('flag', a, [a, b])).toEqual(['A', 'B'])
  expect(everOffered('capital', a, [a])).toEqual(['A City'])
})

test('never shows the same text twice', () => {
  const answer = country('Guyana', 'Georgetown')
  const pool = [
    answer,
    country('Cayman', 'George Town'),
    country('Guadeloupe', 'Basse-Terre'),
    country('Saint Kitts', 'Basseterre'),
    country('Brazil', 'Brasília'),
    country('Copy', 'brasilia'),
  ]
  for (let seed = 1; seed <= 50; seed++) {
    const question = { kind: 'capital' as const, place: answer }
    const { options } = withOptions(question, pool, seeded(seed))
    expect(options).toHaveLength(3)
    expect(options).not.toContain('George Town')
  }
})

test('no flag option with the same flag or a near-identical one', () => {
  const coded = (code: string, flag = code) => country(code, code, { code, flag })
  const pool = ['TD', 'RO', 'NZ', 'AU', 'CK', 'SH', 'FR', 'DE'].map((c) => coded(c))
  const reunion = coded('RE', 'FR')
  const offered = (code: string) =>
    everOffered('flag', pool.find((p) => p.code === code)!, [...pool, reunion])

  expect(offered('TD')).not.toContain('RO')
  expect(offered('FR')).not.toContain('RE')
  // New Zealand is in two groups.
  expect(offered('NZ')).toEqual(['DE', 'FR', 'NZ', 'RE', 'RO', 'TD'])
  // Saint Helena and the Cook Islands are only alike through New Zealand.
  expect(offered('SH')).toContain('CK')
})

test('two wrong options may look alike', () => {
  const coded = (code: string) => country(code, code, { code })
  const pool = ['FR', 'TD', 'RO', 'DE'].map(coded)
  expect(everOffered('flag', pool[0], pool)).toEqual(['DE', 'FR', 'RO', 'TD'])
  const question = { kind: 'flag' as const, place: pool[0] }
  expect(withOptions(question, pool, seeded(1)).options).toHaveLength(4)
})

test('a capital option is never another capital of the answer', () => {
  const bolivia = place('Bolivia', 'sovereign', 'Americas', ['Sucre', 'La Paz'])
  const pool = [bolivia, country('X', 'La Paz'), country('Y', 'Lima')]
  expect(everOffered('capital', bolivia, pool)).toEqual(['Lima', 'Sucre'])
})

test('capital options are first capitals of places whose capital can be asked', () => {
  const answer = country('A')
  const pool = [
    answer,
    place('B', 'sovereign', 'Europe', ['First', 'Second']),
    country('Kuwait', 'Kuwait City', { ask_capital: false }),
  ]
  expect(everOffered('capital', answer, pool)).toEqual(['A City', 'First'])
})

test.each([
  ['IL', 'PS'],
  ['CY', 'XNC'],
])('%s and %s never offer each other’s capital', (one, other) => {
  const a = country(one, one, { code: one })
  const b = country(other, other, { code: other })
  expect(everOffered('capital', a, [a, b])).toEqual([one])
  expect(everOffered('capital', b, [a, b])).toEqual([other])
})

test('a round is shuffled, cut to length and repeats nothing', () => {
  const pool = ['A', 'B', 'C', 'D', 'E'].map((name) => country(name))
  const questions: Question[] = pool.map((p) => ({ kind: 'flag', place: p }))
  const names = (howMany: number | 'all', seed: number) =>
    makeRound(questions, pool, howMany, seeded(seed)).map((q) => q.answer)

  expect(new Set(names(3, 1)).size).toBe(3)
  expect(names(20, 1).sort()).toEqual(['A', 'B', 'C', 'D', 'E'])
  expect(names('all', 1)).toHaveLength(5)
  expect(names('all', 1)).not.toEqual(names('all', 2))
})

test('a shape has four names to choose from, also of places with the same flag', () => {
  const [france, reunion] = ['France', 'Réunion'].map((name) =>
    place(name, 'sovereign', 'Europe', ['Paris'], { flag: 'same' }),
  )
  const question = withOptions({ kind: 'shape', place: france }, [france, reunion], seeded(1))
  expect(question.answer).toBe('France')
  expect(question.options.toSorted()).toEqual(['France', 'Réunion'])
})
