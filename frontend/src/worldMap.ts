import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature, merge, neighbors } from 'topojson-client'
import type { MultiPolygon, Point, Polygon, Topology } from 'topojson-specification'
import { TINTS, type Tint } from './tints'

// The file made by data/build_map.py. Neighbours share their border lines in it.
type Shape = (Polygon | MultiPolygon) & { id?: string; properties?: { within?: string } }
type Marker = Point & { id: string }
type Layer<T> = { type: 'GeometryCollection'; geometries: T[] }
export type World = Omit<Topology, 'objects'> & {
  objects: { places: Layer<Shape>; markers: Layer<Marker> }
}

export type DrawnMap = {
  // One SVG path for each place, and one without a code for all the other land.
  // Each place has a colour that none of its neighbours has.
  shapes: { code?: string; path: string; tint?: Tint }[]
  // Small places also get a dot, because they are hard to see and to click.
  markers: { code: string; x: number; y: number }[]
}

// The size of the drawing in its own units. The page scales it to fit.
export const WIDTH = 960

// The projection turns [longitude, latitude] into [x, y]. Any flat map distorts
// something; this one keeps both the shapes and the sizes reasonable.
const projection = geoNaturalEarth1().fitWidth(WIDTH, { type: 'Sphere' })
// Stops just below South America: Antarctica has nothing to find.
export const HEIGHT = Math.round(projection([0, -58])![1])
/** Turns something with coordinates into the path of an SVG drawing. */
export const toPath = geoPath(projection)

let download: Promise<World> | undefined

/** Downloads the map once, however many pages ask for it. */
export function loadWorld(): Promise<World> {
  download ??= fetch('/map/world.json').then((response) => {
    if (!response.ok) throw new Error(`The map answered ${response.status}`)
    return response.json()
  })
  download.catch(() => (download = undefined)) // so that trying again is possible
  return download
}

/** Draws the world, keeping apart only the places whose code is in `codes`. */
export function drawMap(world: World, codes: Set<string>): DrawnMap {
  // An unrecognised place that is switched off becomes part of the country around it.
  // Anything else without a code of its own is land that belongs to no answer.
  const codeOf = (shape: Shape) =>
    [shape.id, shape.properties?.within].find((c) => c && codes.has(c))
  const drawable = world.objects.places.geometries.filter(
    (shape) => shape.arcs, // the others are too small: they only have a marker
  )
  const groups = new Map<string | undefined, Shape[]>()
  for (const shape of drawable) {
    const code = codeOf(shape)
    groups.set(code, [...(groups.get(code) ?? []), shape])
  }

  const tints = chooseTints(drawable, codeOf)

  return {
    shapes: [...groups].map(([code, shapes]) => ({
      code,
      // merge removes the borders between the shapes it joins.
      path: toPath(merge(world, shapes)) ?? '',
      tint: code ? tints.get(code) : undefined,
    })),
    markers: world.objects.markers.geometries
      .filter((marker) => codes.has(marker.id))
      .map((marker) => {
        const [longitude, latitude] = feature(world, marker).geometry.coordinates
        const [x, y] = projection([longitude, latitude])!
        return { code: marker.id, x, y }
      }),
  }
}

/** Gives each place a colour that its neighbours don't have, as political maps do. */
function chooseTints(shapes: Shape[], codeOf: (shape: Shape) => string | undefined) {
  const bordering = new Map<string, Set<string>>()
  neighbors(shapes).forEach((indexes, i) => {
    const code = codeOf(shapes[i])
    if (!code) return
    const others = bordering.get(code) ?? new Set()
    for (const index of indexes) {
      const other = codeOf(shapes[index])
      if (other && other !== code) others.add(other)
    }
    bordering.set(code, others)
  })

  // The places with most neighbours choose first, because they are the hardest to fit.
  const hardestFirst = [...bordering].sort(([, a], [, b]) => b.size - a.size)
  const tints = new Map<string, Tint>()
  const used = (tint: Tint) => [...tints.values()].filter((t) => t === tint).length
  for (const [code, others] of hardestFirst) {
    const taken = new Set([...others].map((other) => tints.get(other)))
    // The colour used least so far, so that all of them appear about as often.
    const free = TINTS.filter((tint) => !taken.has(tint)).sort((a, b) => used(a) - used(b))
    tints.set(code, free[0])
  }
  return tints
}

// How close to a dot a click has to be, in pixels on the screen. In the sea there is
// room for a thumb. On another country the click has to be on the dot itself, or
// Vatican City would take most of the clicks meant for Italy.
const NEAR_IN_SEA = 22
const NEAR_ON_LAND = 5

/**
 * The place meant by a click at (x, y), in the units of the drawing.
 * `shape` is the code of the shape under it and `pixels` the size of one unit.
 */
export function placeAt(
  { markers }: DrawnMap,
  { x, y }: { x: number; y: number },
  shape: string | undefined,
  pixels: number,
): string | undefined {
  let closest = shape
  let limit = shape ? NEAR_ON_LAND : NEAR_IN_SEA
  for (const marker of markers) {
    const distance = Math.hypot(marker.x - x, marker.y - y) * pixels
    if (distance <= limit) {
      closest = marker.code
      limit = distance
    }
  }
  return closest
}
