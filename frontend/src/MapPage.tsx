import { useMemo, useState } from 'react'
import PlacesLoader from './PlacesLoader'
import type { Place } from './usePlaces'
import { useWorld } from './useWorld'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

export default function MapPage() {
  const { world, failed, tryAgain } = useWorld()
  return (
    <>
      <h1>Map</h1>
      <PlacesLoader>
        {(places) =>
          world ? (
            <Explore places={places} world={world} />
          ) : failed ? (
            <div role="alert">
              <p>The map could not be loaded.</p>
              <button onClick={tryAgain}>Try again</button>
            </div>
          ) : (
            <p role="status">Loading…</p>
          )
        }
      </PlacesLoader>
    </>
  )
}

/** Click a place to see what it is. */
function Explore({ places, world }: { places: Place[]; world: World }) {
  const [dependencies, setDependencies] = useState(true)
  const [unrecognised, setUnrecognised] = useState(false)
  const [chosen, setChosen] = useState<string>()

  // Working out the shapes takes a moment, so only do it when a toggle changes.
  const shown = useMemo(() => {
    const on = { sovereign: true, dependency: dependencies, unrecognised }
    return places.filter((place) => on[place.category])
  }, [places, dependencies, unrecognised])
  const drawn = useMemo(
    () => drawMap(world, new Set(shown.map((place) => place.code))),
    [world, shown],
  )
  const marks = useMemo(() => (chosen ? { [chosen]: 'chosen' } : {}), [chosen])
  const place = shown.find(({ code }) => code === chosen)

  return (
    <>
      <WorldMap drawn={drawn} marks={marks} onPick={setChosen} />
      <div role="status" className="map-place">
        {place ? (
          <>
            <img src={`/flags/${place.flag}.svg`} alt="" />
            <div>
              <strong>{place.name}</strong>
              <span className="capitals">{place.capitals.join(', ')}</span>
            </div>
          </>
        ) : (
          <p>Choose a place on the map to see what it is.</p>
        )}
      </div>
      <fieldset>
        <legend>Also show</legend>
        <label className="option">
          <input
            type="checkbox"
            checked={dependencies}
            onChange={(event) => setDependencies(event.target.checked)}
          />
          Dependencies
        </label>
        <label className="option">
          <input
            type="checkbox"
            checked={unrecognised}
            onChange={(event) => setUnrecognised(event.target.checked)}
          />
          Unrecognised or partly recognised
        </label>
      </fieldset>
    </>
  )
}
