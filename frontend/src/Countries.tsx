import { groupPlaces } from './groupPlaces'
import PlacesLoader from './PlacesLoader'
import type { Place } from './usePlaces'

export default function Countries() {
  return <PlacesLoader>{(places) => <CountryList places={places} />}</PlacesLoader>
}

function CountryList({ places }: { places: Place[] }) {
  const countries = places.filter((place) => place.category === 'sovereign')

  return (
    <>
      <h1>{countries.length} countries</h1>
      {groupPlaces(places).map((group) => (
        <PlaceList key={group.title} title={group.title} places={group.places} />
      ))}
    </>
  )
}

function PlaceList({ title, places }: { title: string; places: Place[] }) {
  return (
    <section className="band">
      <h2>
        {title} <span className="count">{places.length}</span>
      </h2>
      <ul className="places">
        {places.map((place) => (
          <li key={place.code}>
            {/* The name is right below, so screen readers can skip the image. */}
            <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
            {place.name}
            <span className="capitals">{place.capitals.join(', ')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
