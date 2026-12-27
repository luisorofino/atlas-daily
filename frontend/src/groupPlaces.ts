import { texts } from './languages'
import type { Place } from './usePlaces'

/** Countries by region, then the other categories. Used wherever places are listed. */
export function groupPlaces(places: Place[]) {
  const inCategory = (category: Place['category']) =>
    places.filter((place) => place.category === category)
  const countries = inCategory('sovereign')
  const regions = [...new Set(countries.map((place) => place.region))].sort()

  return [
    ...regions.map((region) => ({
      id: region.toLowerCase(),
      title: texts().regions[region] ?? region,
      places: countries.filter((place) => place.region === region),
    })),
    {
      id: 'dependencies',
      title: texts().dependencies,
      places: inCategory('dependency'),
    },
    {
      id: 'unrecognised',
      title: texts().unrecognised,
      places: inCategory('unrecognised'),
    },
  ]
}
