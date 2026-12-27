import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { texts } from './languages'
import Option from './Option'
import PlacesLoader from './PlacesLoader'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

export default function MapPage() {
  return (
    <>
      <h1>{texts().map}</h1>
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
  const t = texts().worldMap
  const [dependencies, setDependencies] = useState(true)
  // The address can say which place to start with: /map?place=ES.
  const [address] = useSearchParams()
  const first = places.find(({ code }) => code === address.get('place'))
  const [unrecognised, setUnrecognised] = useState(first?.category === 'unrecognised')
  const [chosen, setChosen] = useState(first?.code)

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
        <WorldMap drawn={drawn} marks={marks} onPick={setChosen} show={first?.code} />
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
              <p>{t.choose}</p>
            )}
          </div>
          <fieldset>
            <legend>{t.alsoShow}</legend>
            <Option
              type="checkbox"
              look="chip"
              checked={dependencies}
              onChange={setDependencies}
            >
              {texts().dependencies}
            </Option>
            <Option
              type="checkbox"
              look="chip"
              checked={unrecognised}
              onChange={setUnrecognised}
            >
              {texts().unrecognised}
            </Option>
          </fieldset>
        </div>
      </div>
      <p>{t.toBeAsked}</p>
    </>
  )
}
