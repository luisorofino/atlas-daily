import { useState } from 'react'
import { groupPlaces } from './groupPlaces'
import { texts } from './languages'
import PlaceDetails from './PlaceDetails'
import PlacesLoader from './PlacesLoader'
import { TINTS, type Tint } from './tints'
import type { Place } from './usePlaces'

export default function Countries() {
  return <PlacesLoader>{(places) => <CountryList places={places} />}</PlacesLoader>
}

function CountryList({ places }: { places: Place[] }) {
  const [open, setOpen] = useState<Place>()
  const countries = places.filter((place) => place.category === 'sovereign')
  const groups = groupPlaces(places).map((group, i) => ({
    ...group,
    tint: TINTS[i % TINTS.length],
  }))

  return (
    <>
      <h1>{texts().countryList.title(countries.length)}</h1>
      <nav aria-label={texts().setup.regions} className="jump">
        {groups.map(({ id, title, tint }) => (
          <a key={id} href={`#${id}`} className={`tinted ${tint}`}>
            {title}
          </a>
        ))}
      </nav>
      {groups.map((group) => (
        <PlaceList key={group.id} {...group} onOpen={setOpen} />
      ))}
      {open && (
        <PlaceDetails key={open.code} place={open} onClose={() => setOpen(undefined)} />
      )}
    </>
  )
}

function PlaceList({
  id,
  title,
  places,
  tint,
  onOpen,
}: {
  id: string
  title: string
  places: Place[]
  tint: Tint
  onOpen: (place: Place) => void
}) {
  return (
    <section id={id} className={`region ${tint}`}>
      <h2>
        {title} <span className="count">{places.length}</span>
      </h2>
      <ul className="places">
        {places.map((place) => (
          <PlaceCard key={place.code} place={place} onOpen={() => onOpen(place)} />
        ))}
      </ul>
    </section>
  )
}

function PlaceCard({ place, onOpen }: { place: Place; onOpen: () => void }) {
  return (
    <li>
      <button type="button" aria-haspopup="dialog" onClick={onOpen}>
        {/* The name is right below, so screen readers can skip the image. */}
        <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
        {place.name}
        <span className="capitals">{place.capitals.join(', ')}</span>
      </button>
    </li>
  )
}
