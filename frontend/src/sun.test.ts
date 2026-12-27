import { expect, test } from 'vitest'
import { midnightLongitude, sunLatitude } from './sun'

test('midnight leaves Greenwich to the west and comes back from the east', () => {
  const at = (time: string) => midnightLongitude(new Date(`2027-01-03T${time}Z`))
  expect(at('00:00')).toBeCloseTo(0)
  expect(at('06:00')).toBe(-90) // the Americas
  expect(at('18:00')).toBe(90) // Asia
  expect(at('23:56')).toBe(1) // almost there
})

test('the sun is north in June, south in December and over the equator in March', () => {
  const on = (day: string) => sunLatitude(new Date(`${day}T12:00Z`))
  expect(on('2027-06-21')).toBeCloseTo(23.4, 0)
  expect(on('2027-12-21')).toBeCloseTo(-23.4, 0)
  expect(Math.abs(on('2027-03-20'))).toBeLessThan(2)
})
