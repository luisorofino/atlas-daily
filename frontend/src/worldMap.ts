import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature, merge } from 'topojson-client'
import type { MultiPolygon, Point, Polygon, Topology } from 'topojson-specification'

// The file made by data/build_map.py. Neighbours share their border lines in it.
type Shape = (Polygon | MultiPolygon) & { id?: string; properties?: { within?: string } }
type Marker = Point & { id: string }
type Layer<T> = { type: 'GeometryCollection'; geometries: T[] }
export type World = Omit<Topology, 'objects'> & {
  objects: { places: Layer<Shape>; markers: Layer<Marker> }
}

export type DrawnMap = {
  // One SVG path for each place, and one without a code for all the other land.
  shapes: { code?: string; path: string }[]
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
  const path = geoPath(projection)

  // An unrecognised place that is switched off becomes part of the country around it.
  // Anything else without a code of its own is land that belongs to no answer.
  const groups = new Map<string | undefined, Shape[]>()
  for (const shape of world.objects.places.geometries) {
    if (!shape.arcs) continue // too small to have a shape: it only has a marker
    const code = [shape.id, shape.properties?.within].find((c) => c && codes.has(c))
    groups.set(code, [...(groups.get(code) ?? []), shape])
  }

  return {
    shapes: [...groups].map(([code, shapes]) => ({
      code,
      // merge removes the borders between the shapes it joins.
      path: path(merge(world, shapes)) ?? '',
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

// How close to a dot a click has to be, in pixels on the screen. In the sea there is
// room for a thumb. On another country the click has to be on the dot itself, or
// Vatican City would take most of the clicks meant for Italy.
const NEAR_IN_SEA = 22
const NEAR_ON_LAND = 7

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
