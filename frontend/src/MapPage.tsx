import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import Option from './Option'
import PlacesLoader from './PlacesLoader'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

export default function MapPage() {
  return (
    <>
      <h1>Map</h1>
      <PlacesLoader>
        {(places) => (
          <WorldLoader>{(world) => <Explore places={places} world={world} />}</WorldLoader>
        )}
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
      <div className="explore">
        <WorldMap drawn={drawn} marks={marks} onPick={setChosen} />
        <div className="explore-foot">
          <div role="status" className="map-place panel">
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
            <Option
              type="checkbox"
              look="chip"
              checked={dependencies}
              onChange={setDependencies}
            >
              Dependencies
            </Option>
            <Option
              type="checkbox"
              look="chip"
              checked={unrecognised}
              onChange={setUnrecognised}
            >
              Unrecognised or partly recognised
            </Option>
          </fieldset>
        </div>
      </div>
      <p>
        To be asked where places are, tick “Places on the map” in{' '}
        <Link to="/practice">Practice</Link>.
      </p>
    </>
  )
}
