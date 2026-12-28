import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import Icon from './Icon'
import { language, texts } from './languages'
import Outline from './Outline'
import { formatArea, formatPopulation } from './quizzes'
import type { Place } from './usePlaces'

/** What we know about a place. A new fact is a line here. */
function facts(place: Place): [title: string, value: string | undefined][] {
  const t = texts().details
  const { locale } = language()
  return [
    [t.capital(place.capitals.length), place.capitals.join(', ') || t.noCapital],
    [t.region, texts().regions[place.region] ?? place.region],
    [t.category, t.categories[place.category]],
    [
      t.population(place.population_year),
      place.population ? formatPopulation(place.population, locale) : undefined,
    ],
    [t.area, place.area ? formatArea(place.area, locale) : undefined],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]))
}

/** The list of facts, for the tile and for the map. */
export function PlaceFacts({ place }: { place: Place }) {
  return (
    <dl>
      {facts(place).map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A tile over the page with everything about one place. */
export default function PlaceDetails({
  place,
  onClose,
}: {
  place: Place
  onClose: () => void
}) {
  const t = texts().details
  // The browser's own dialog: it keeps the keyboard inside, and Escape closes it.
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current!.showModal(), [])

  return (
    <dialog
      ref={dialog}
      className="details"
      aria-labelledby="details-name"
      onClose={onClose}
      // What is inside covers the whole tile, so this is a click outside it.
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div>
        <div className="details-top">
          <img src={`/flags/${place.flag}.svg`} alt="" />
          {/* The tiniest places have none: they would only be a dot. */}
          {place.shape && <Outline shape={place.shape} text="" />}
        </div>
        <h2 id="details-name">{place.name}</h2>
        <PlaceFacts place={place} />
        <div className="actions">
          <button type="button" className="primary" onClick={() => dialog.current!.close()}>
            {t.close}
          </button>
          <Link to={`/map?place=${place.code}`}>
            <Icon name="map" />
            {t.seeOnMap}
          </Link>
        </div>
      </div>
    </dialog>
  )
}
