import { expect, test } from 'vitest'
import { areJoined, neighbours, onShortestWays, shortestWay } from './borders'
import list from './borders.json'
import { pickCountry, pickEnds, pickPair } from './gameRules'
import { place } from './testPlaces'

const ALL = new Set(Object.keys(list))
const COUNTRIES = [...ALL].map((code) => place(code, 'sovereign', 'Any', []))

/** Random numbers that are the same in every run. */
function numbers(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

test('neighbours only count when they are in the game', () => {
  expect(neighbours('PT', ALL)).toEqual(['ES'])
  expect(neighbours('RS', ALL)).toContain('XK')
  expect(neighbours('RS', new Set(['RS', 'HU']))).toEqual(['HU'])
  expect(neighbours('IS', ALL)).toEqual([])
  // The map of the games draws Kosovo as part of Serbia.
  expect(neighbours('AL', new Set(['AL', 'GR', 'ME', 'MK', 'RS']))).toEqual(['GR', 'ME', 'MK', 'RS'])
  // Kaliningrad doesn't count, but the rest of Russia does.
  expect(neighbours('PL', ALL)).toEqual(['BY', 'CZ', 'DE', 'LT', 'SK', 'UA'])
  expect(neighbours('LT', ALL)).toEqual(['BY', 'LV', 'PL'])
  expect(neighbours('RU', ALL)).toEqual(expect.arrayContaining(['LV', 'EE', 'FI', 'BY']))
})

test('the shortest way between two countries, or none over the sea', () => {
  expect(shortestWay('PT', 'DE', ALL)).toEqual(['PT', 'ES', 'FR', 'DE'])
  expect(shortestWay('PT', 'BR', ALL)).toEqual([])
  expect(onShortestWays('PT', 'BR', ALL)).toEqual([])
  // Two ways of the same length: through Switzerland, or through Italy.
  const ways = onShortestWays('FR', 'AT', ALL)
  expect(ways).toEqual(expect.arrayContaining(['FR', 'CH', 'DE', 'IT', 'AT']))
  expect(ways).toHaveLength(5)
})

test('a route is complete when it joins both ends, in any order', () => {
  expect(areJoined('PT', 'DE', ['FR'])).toBe(false)
  expect(areJoined('PT', 'DE', ['FR', 'ES'])).toBe(true)
  expect(areJoined('PT', 'DE', ['FR', 'JP', 'ES'])).toBe(true)
})

test('every route has a way with two to five countries in between', () => {
  const random = numbers(7)
  for (let i = 0; i < 300; i++) {
    const [from, to] = pickEnds(COUNTRIES, random)
    const between = shortestWay(from.code, to.code, ALL).length - 2
    expect(between).toBeGreaterThanOrEqual(2)
    expect(between).toBeLessThanOrEqual(5)
    expect(neighbours(pickCountry(COUNTRIES, random).code, ALL).length).toBeGreaterThan(1)
  }
})

test('two countries to compare are never too close, and get more alike', () => {
  const random = numbers(3)
  const sized = Array.from({ length: 60 }, (_, i) =>
    place(`P${i}`, 'sovereign', 'Any', [], { area: 1.15 ** i }),
  )
  for (const streak of [0, 4, 50]) {
    for (let i = 0; i < 100; i++) {
      const [a, b] = pickPair(sized, 'area', streak, random).map(({ area }) => area!)
      const times = Math.max(a, b) / Math.min(a, b)
      expect(times).toBeGreaterThanOrEqual(1.1)
      expect(times).toBeLessThanOrEqual(Math.max(2, 10 - streak))
    }
  }
})
