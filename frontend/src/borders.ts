import list from './borders.json'

// By code: the places that share a land border with each one. Made by data/build.py.
const BORDERS: Record<string, string[]> = list

/** The neighbours of a place, counting only the places in `among`. */
export const neighbours = (code: string, among: Set<string>) =>
  (BORDERS[code] ?? []).filter((other) => among.has(other))

/** How many borders you cross to get from one place to each other one, by land. */
export function distances(from: string, among: Set<string>): Map<string, number> {
  const crossed = new Map([[from, 0]])
  // A Map also goes through what is added on the way, so the nearest always come first.
  for (const [code, borders] of crossed) {
    for (const next of neighbours(code, among)) {
      if (!crossed.has(next)) crossed.set(next, borders + 1)
    }
  }
  return crossed
}

/** The places on any of the shortest ways between two, both ends included. */
export function onShortestWays(from: string, to: string, among: Set<string>): string[] {
  const start = distances(from, among)
  const end = distances(to, among)
  const shortest = start.get(to)
  if (shortest === undefined) return []
  return [...start.keys()].filter((code) => start.get(code)! + end.get(code)! === shortest)
}

/** One of the shortest ways, in order, both ends included. */
export function shortestWay(from: string, to: string, among: Set<string>): string[] {
  const left = distances(to, among)
  if (!left.has(from)) return []
  const way = [from]
  while (way.at(-1) !== to) {
    const here = way.at(-1)!
    way.push(neighbours(here, among).find((next) => left.get(next)! < left.get(here)!)!)
  }
  return way
}

/** Whether you can get from one to the other going only through these places. */
export const areJoined = (from: string, to: string, through: string[]) =>
  distances(from, new Set([from, to, ...through])).has(to)
