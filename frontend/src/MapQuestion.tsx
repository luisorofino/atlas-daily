import { useMemo } from 'react'
import type { Verdict } from './typed'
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
  verdict: Verdict | undefined
  onAnswer: (verdict: Verdict) => void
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
  verdict,
  onAnswer,
}: Props & { world: World }) {
  const drawn = useMemo(
    () => drawMap(world, new Set(pool.map(({ code }) => code))),
    [world, pool],
  )
  const marks = useMemo(() => {
    if (!verdict) return {}
    const picked = pool.find(({ name }) => name === verdict.text)
    // The right one goes last, so that it wins when both are the same place.
    return { ...(picked && { [picked.code]: 'wrong' }), [place.code]: 'right' }
  }, [pool, place, verdict])

  function pick(code: string) {
    if (verdict) return
    const { name } = pool.find((other) => other.code === code)!
    onAnswer({ text: name, right: code === place.code })
  }

  return (
    <>
      <WorldMap
        key={number}
        drawn={drawn}
        marks={marks}
        onPick={pick}
        show={verdict && !verdict.right ? place.code : undefined}
      />
      {!verdict && (
        <div className="actions map-skip">
          <button type="button" onClick={() => onAnswer({ text: '', right: false })}>
            I don’t know
          </button>
        </div>
      )}
    </>
  )
}
