import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import Icon from './Icon'
import { language, texts } from './languages'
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
      // The figures aren't exact, so don't make them look like it: 48.8 million, 368,000.
      place.population?.toLocaleString(locale, {
        notation: place.population < 1_000_000 ? 'standard' : 'compact',
        compactDisplay: 'long',
        maximumSignificantDigits: 3,
      }),
    ],
    [
      t.area,
      place.area &&
        `${place.area.toLocaleString(locale, { maximumFractionDigits: place.area < 10 ? 2 : 0 })} km²`,
    ],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]))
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
        <img src={`/flags/${place.flag}.svg`} alt="" />
        <h2 id="details-name">{place.name}</h2>
        <dl>
          {facts(place).map(([title, value]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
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
