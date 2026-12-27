import { distances, neighbours } from './borders'
import type { Place } from './usePlaces'

export type Measure = 'population' | 'area'

const anyOf = <T,>(list: T[], random: () => number) =>
  list[Math.floor(random() * list.length)]

// Our figures aren't exact, so two that are closer than this could be the other way round.
const TOO_CLOSE = 1.1

/** Two countries to compare. The longer the streak, the more alike they are. */
export function pickPair(
  countries: Place[],
  measure: Measure,
  streak: number,
  random: () => number,
): [Place, Place] {
  const most = Math.max(2, 10 - streak)
  const pairs = countries.flatMap((one) =>
    countries
      .filter((other) => {
        const times = other[measure]! / one[measure]!
        return times >= TOO_CLOSE && times <= most
      })
      .map((other): [Place, Place] => [one, other]),
  )
  // First any country, then any that goes with it. Otherwise the same ones come up a lot.
  const [first] = anyOf(pairs, random)
  const pair = anyOf(pairs.filter(([one]) => one === first), random)
  return random() < 0.5 ? pair : [pair[1], pair[0]]
}

/** A country with at least two neighbours. */
export function pickCountry(countries: Place[], random: () => number): Place {
  const codes = codesOf(countries)
  return anyOf(
    countries.filter(({ code }) => neighbours(code, codes).length >= 2),
    random,
  )
}

// How many countries there are between the two ends, at least and at most.
const BETWEEN = [2, 5]

/** Two countries that you can go between by land, but aren't too close. */
export function pickEnds(countries: Place[], random: () => number): [Place, Place] {
  const codes = codesOf(countries)
  const farFrom = (one: Place) => {
    const crossed = distances(one.code, codes)
    return countries.filter(({ code }) => {
      const between = (crossed.get(code) ?? 0) - 1
      return between >= BETWEEN[0] && between <= BETWEEN[1]
    })
  }
  const from = anyOf(countries.filter((one) => farFrom(one).length > 0), random)
  return [from, anyOf(farFrom(from), random)]
}

/** In a route: how many countries you may name, when this many are enough. */
export const triesFor = (between: number) => between + 3

export const codesOf = (places: Place[]) => new Set(places.map(({ code }) => code))
