import type { Place } from './usePlaces'

/** Countries by region, then the other categories. Used wherever places are listed. */
export function groupPlaces(places: Place[]) {
  const inCategory = (category: Place['category']) =>
    places.filter((place) => place.category === category)
  const countries = inCategory('sovereign')
  const regions = [...new Set(countries.map((place) => place.region))].sort()

  return [
    ...regions.map((region) => ({
      title: region,
      places: countries.filter((place) => place.region === region),
    })),
    { title: 'Dependencies', places: inCategory('dependency') },
    { title: 'Unrecognised or partly recognised', places: inCategory('unrecognised') },
  ]
}
