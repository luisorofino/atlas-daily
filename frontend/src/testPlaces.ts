import type { Place } from './usePlaces'

/** A made-up place for tests; its name doubles as its code. */
export function place(
  name: string,
  category: Place['category'],
  region: string,
  capitals: string[],
  extra: Partial<Place> = {},
): Place {
  return {
    code: name,
    name,
    category,
    region,
    subregion: '',
    capitals,
    ask_capital: true,
    flag: name.toLowerCase(),
    ask_flag: true,
    name_shortcuts: [],
    capital_shortcuts: [],
    ...extra,
  }
}
