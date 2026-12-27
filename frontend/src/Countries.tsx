import { usePlaces, type Place } from './usePlaces'

export default function Countries() {
  const { result, tryAgain } = usePlaces()

  if (result.status === 'loading') {
    return (
      <p role="status">
        {result.slow
          ? 'The server is waking up. This can take about a minute.'
          : 'Loading…'}
      </p>
    )
  }

  if (result.status === 'failed') {
    return (
      <div role="alert">
        <p>The countries could not be loaded.</p>
        <button onClick={tryAgain}>Try again</button>
      </div>
    )
  }

  const inCategory = (category: Place['category']) =>
    result.places.filter((place) => place.category === category)
  const countries = inCategory('sovereign')

  return (
    <>
      <h1>{countries.length} countries</h1>
      {[...groupByRegion(countries)].map(([region, places]) => (
        <PlaceList key={region} title={region} places={places} />
      ))}
      <PlaceList title="Dependencies" places={inCategory('dependency')} />
      <PlaceList
        title="Unrecognised or partly recognised"
        places={inCategory('unrecognised')}
      />
    </>
  )
}

function PlaceList({ title, places }: { title: string; places: Place[] }) {
  return (
    <section>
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

function groupByRegion(places: Place[]) {
  const regions = new Map<string, Place[]>()
  for (const place of places) {
    regions.set(place.region, [...(regions.get(place.region) ?? []), place])
  }
  return new Map([...regions].sort(([a], [b]) => a.localeCompare(b)))
}
