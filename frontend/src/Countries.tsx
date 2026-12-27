import { groupPlaces } from './groupPlaces'
import { texts } from './languages'
import PlacesLoader from './PlacesLoader'
import { TINTS, type Tint } from './tints'
import type { Place } from './usePlaces'

export default function Countries() {
  return <PlacesLoader>{(places) => <CountryList places={places} />}</PlacesLoader>
}

function CountryList({ places }: { places: Place[] }) {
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
        <PlaceList key={group.id} {...group} />
      ))}
    </>
  )
}

function PlaceList({
  id,
  title,
  places,
  tint,
}: {
  id: string
  title: string
  places: Place[]
  tint: Tint
}) {
  return (
    <section id={id} className={`region ${tint}`}>
      <h2>
        {title} <span className="count">{places.length}</span>
      </h2>
      <ul className="places">
        {places.map((place) => (
          <PlaceCard key={place.code} place={place} />
        ))}
      </ul>
    </section>
  )
}

function PlaceCard({ place }: { place: Place }) {
  return (
    <li>
      {/* The name is right below, so screen readers can skip the image. */}
      <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
      {place.name}
      <span className="capitals">{place.capitals.join(', ')}</span>
    </li>
  )
}
