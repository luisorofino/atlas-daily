import { useMemo } from 'react'
import { codesOf } from './gameRules'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

type Props = {
  countries: Place[]
  // The map opens with these in view.
  startAt: Place[]
  chosen: Place[]
  right: Place[]
  wrong: Place[]
}

/** A map to look at, with some countries marked. */
export default function GameMap(props: Props) {
  return <WorldLoader>{(world) => <Marked world={world} {...props} />}</WorldLoader>
}

function Marked({ world, countries, startAt, ...marked }: Props & { world: World }) {
  const drawn = useMemo(() => drawMap(world, codesOf(countries)), [world, countries])
  // The later ones win: an end of the route is also on the way.
  const marks = Object.fromEntries(
    (['right', 'wrong', 'chosen'] as const).flatMap((look) =>
      marked[look].map(({ code }) => [code, look]),
    ),
  )
  return (
    <WorldMap
      drawn={drawn}
      marks={marks}
      onPick={() => {}}
      startAt={startAt.map(({ code }) => code)}
    />
  )
}
