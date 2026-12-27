import type { Place } from './usePlaces'

// What the visitor wants to practise. Plain data, so it can be saved as JSON.
export type Choice = {
  flags: boolean
  capitals: boolean
  map: boolean
  shapes: boolean
  // Which categories of places to include.
  countries: boolean
  dependencies: boolean
  unrecognised: boolean
  mode: 'region' | 'hand'
  // We remember the regions switched off, so everything is on without knowing their names.
  skippedRegions: string[]
  // Codes of the places picked by hand.
  picked: string[]
  // Pick one of four options, or type the answer.
  answerWith: 'options' | 'text'
  // Questions per round. Can be more than there are: then all of them are asked.
  howMany: number | 'all'
}

// "map" asks to find the place on the map.
export type Question = { kind: 'flag' | 'capital' | 'map' | 'shape'; place: Place }

export const defaultChoice: Choice = {
  flags: true,
  capitals: true,
  map: false,
  shapes: false,
  countries: true,
  dependencies: false,
  unrecognised: false,
  mode: 'region',
  skippedRegions: [],
  picked: [],
  answerWith: 'options',
  howMany: 10,
}

/** The places in the categories that are switched on. */
export function availablePlaces(places: Place[], choice: Choice): Place[] {
  const on = {
    sovereign: choice.countries,
    dependency: choice.dependencies,
    unrecognised: choice.unrecognised,
  }
  return places.filter((place) => on[place.category])
}

/** The available places that are also in a chosen region, or picked by hand. */
export function chosenPlaces(places: Place[], choice: Choice): Place[] {
  return availablePlaces(places, choice).filter((place) =>
    choice.mode === 'region'
      ? !choice.skippedRegions.includes(place.region)
      : choice.picked.includes(place.code),
  )
}

/** Everything that can be asked. Some places have no flag, capital or outline to ask. */
export function possibleQuestions(places: Place[], choice: Choice): Question[] {
  return chosenPlaces(places, choice).flatMap((place) => {
    const questions: Question[] = []
    if (choice.flags && place.ask_flag) questions.push({ kind: 'flag', place })
    if (choice.capitals && place.ask_capital) questions.push({ kind: 'capital', place })
    if (choice.shapes && place.shape) questions.push({ kind: 'shape', place })
    if (choice.map) questions.push({ kind: 'map', place })
    return questions
  })
}

// Change the number if a saved choice can no longer be read the same way.
const STORAGE_KEY = 'atlas-daily.practice.v1'

/** The saved choice. Anything missing or damaged gets its default. */
export function loadChoice(): Choice {
  try {
    // Reading can throw too, for example when the browser blocks storage.
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    const flag = (value: unknown, otherwise: boolean) =>
      typeof value === 'boolean' ? value : otherwise
    const texts = (value: unknown) =>
      Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []

    return {
      flags: flag(saved.flags, defaultChoice.flags),
      capitals: flag(saved.capitals, defaultChoice.capitals),
      map: flag(saved.map, defaultChoice.map),
      shapes: flag(saved.shapes, defaultChoice.shapes),
      countries: flag(saved.countries, defaultChoice.countries),
      dependencies: flag(saved.dependencies, defaultChoice.dependencies),
      unrecognised: flag(saved.unrecognised, defaultChoice.unrecognised),
      mode: saved.mode === 'hand' ? 'hand' : 'region',
      skippedRegions: texts(saved.skippedRegions),
      picked: texts(saved.picked),
      answerWith: saved.answerWith === 'text' ? 'text' : 'options',
      howMany:
        saved.howMany === 'all' || (Number.isInteger(saved.howMany) && saved.howMany >= 1)
          ? saved.howMany
          : defaultChoice.howMany,
    }
  } catch {
    return defaultChoice
  }
}

export function saveChoice(choice: Choice): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choice))
  } catch {
    // Storage is full or blocked: the choice just won't survive a reload.
  }
}
