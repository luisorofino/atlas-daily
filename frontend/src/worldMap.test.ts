import { readFileSync } from 'node:fs'
import { neighbors } from 'topojson-client'
import { expect, test } from 'vitest'
import { drawMap, placeAt, type DrawnMap, type World } from './worldMap'

// The real map file: these tests are about its contents as much as about the code.
const world: World = JSON.parse(readFileSync('public/map/world.json', 'utf-8'))
const shapesOf = (drawn: DrawnMap) => drawn.shapes.map(({ code }) => code)
const pathOf = (drawn: DrawnMap, code?: string) =>
  drawn.shapes.find((shape) => shape.code === code)?.path

test('draws the places asked for, and the rest as land without an answer', () => {
  const drawn = drawMap(world, new Set(['ES', 'VA']))

  expect(shapesOf(drawn).sort()).toEqual(['ES', 'VA', undefined])
  expect(drawn.markers.map(({ code }) => code)).toEqual(['VA'])
  expect(drawn.shapes.every(({ path }) => path && !path.includes('NaN'))).toBe(true)
})

test('an unrecognised place that is off is part of the country around it', () => {
  const off = drawMap(world, new Set(['RS']))
  const on = drawMap(world, new Set(['RS', 'XK']))

  expect(shapesOf(off)).not.toContain('XK')
  expect(pathOf(on, 'XK')).toBeDefined()
  expect(pathOf(off, 'RS')).not.toBe(pathOf(on, 'RS'))
})

test('Taiwan and Western Sahara belong to nobody when they are off', () => {
  const off = drawMap(world, new Set(['CN', 'MA']))
  const on = drawMap(world, new Set(['CN', 'MA', 'TW', 'EH']))

  expect(pathOf(off, 'CN')).toBe(pathOf(on, 'CN'))
  expect(pathOf(off, 'MA')).toBe(pathOf(on, 'MA'))
})

test('no two neighbours have the same colour', () => {
  const shapes = world.objects.places.geometries.filter(({ arcs }) => arcs)
  const codes = shapes.flatMap(({ id }) => id ?? [])
  const tints = new Map(
    drawMap(world, new Set(codes)).shapes.map(({ code, tint }) => [code, tint]),
  )

  expect(codes.every((code) => tints.get(code))).toBe(true)
  const clashes = neighbors(shapes).flatMap((others, i) =>
    others
      .filter((j) => shapes[i].id && tints.get(shapes[i].id) === tints.get(shapes[j].id))
      .map((j) => [shapes[i].id, shapes[j].id]),
  )
  expect(clashes).toEqual([])
})

const dots = {
  shapes: [],
  markers: [
    { code: 'VA', x: 100, y: 100 },
    { code: 'SM', x: 110, y: 100 },
  ],
}

test('in the sea, a click near a dot means the closest dot', () => {
  expect(placeAt(dots, { x: 104, y: 100 }, undefined, 1)).toBe('VA')
  expect(placeAt(dots, { x: 107, y: 100 }, undefined, 1)).toBe('SM')
  expect(placeAt(dots, { x: 60, y: 100 }, undefined, 1)).toBeUndefined()
})

test('on a country, only a click on the dot itself means the dot', () => {
  expect(placeAt(dots, { x: 90, y: 100 }, 'IT', 1)).toBe('IT')
  expect(placeAt(dots, { x: 97, y: 100 }, 'IT', 1)).toBe('VA')
  // Zoomed in ten times, the same point is far from the dot on the screen.
  expect(placeAt(dots, { x: 97, y: 100 }, 'IT', 10)).toBe('IT')
})
