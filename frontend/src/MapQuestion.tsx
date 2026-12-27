import { useMemo } from 'react'
import { texts } from './languages'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

type Props = {
  // The place to find.
  place: Place
  // Every place that can be clicked: those in the categories that are switched on.
  pool: Place[]
  // Changes with each question, so that the map starts again from the whole world.
  number: number
  // The code of the place the player clicked, or "" for "I don't know".
  picked: string | undefined
  // Whether the answer may be shown.
  answered: boolean
  onPick: (code: string) => void
}

/** Asks to click a place on the map, then marks it. */
export default function MapQuestion(props: Props) {
  return <WorldLoader>{(world) => <Finder world={world} {...props} />}</WorldLoader>
}

function Finder({
  world,
  place,
  pool,
  number,
  picked,
  answered,
  onPick,
}: Props & { world: World }) {
  const drawn = useMemo(
    () => drawMap(world, new Set(pool.map(({ code }) => code))),
    [world, pool],
  )
  const marks = useMemo((): Record<string, string> => {
    if (!answered) return {}
    // The right one goes last, so that it wins when both are the same place.
    return { ...(picked && { [picked]: 'wrong' }), [place.code]: 'right' }
  }, [place, picked, answered])

  const pick = (code: string) => {
    if (picked === undefined) onPick(code)
  }

  return (
    <>
      <WorldMap
        key={number}
        drawn={drawn}
        marks={marks}
        onPick={pick}
        show={answered && picked !== place.code ? place.code : undefined}
      />
      {picked === undefined && (
        <div className="actions map-skip">
          <button type="button" onClick={() => onPick('')}>
            {texts().round.dontKnow}
          </button>
        </div>
      )}
    </>
  )
}
