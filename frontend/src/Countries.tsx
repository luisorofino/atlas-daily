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

  return (
    <>
      <h1>{result.places.length} countries</h1>
      {[...groupByRegion(result.places)].map(([region, places]) => (
        <section key={region}>
          <h2>
            {region} <span className="count">{places.length}</span>
          </h2>
          <ul className="places">
            {places.map((place) => (
              <li key={place.code}>
                {/* The name is right below, so screen readers can skip the image. */}
                <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
                {place.name}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function groupByRegion(places: Place[]) {
  const regions = new Map<string, Place[]>()
  for (const place of places) {
    regions.set(place.region, [...(regions.get(place.region) ?? []), place])
  }
  return new Map([...regions].sort(([a], [b]) => a.localeCompare(b)))
}
