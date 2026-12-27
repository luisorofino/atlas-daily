import { useEffect, useState } from 'react'
import PlacePicker from './PlacePicker'
import PlacesLoader from './PlacesLoader'
import {
  availablePlaces,
  chosenPlaces,
  loadChoice,
  possibleQuestions,
  saveChoice,
  type Choice,
} from './practice'
import type { Place } from './usePlaces'

export default function Practice() {
  return (
    <>
      <h1>Practice</h1>
      <PlacesLoader>{(places) => <Setup places={places} />}</PlacesLoader>
    </>
  )
}

function Setup({ places }: { places: Place[] }) {
  const [choice, setChoice] = useState(loadChoice)
  useEffect(() => saveChoice(choice), [choice])

  const change = (part: Partial<Choice>) => setChoice({ ...choice, ...part })

  const toggle = (
    name: 'flags' | 'capitals' | 'dependencies' | 'unrecognised',
    label: string,
  ) => (
    <label className="option">
      <input
        type="checkbox"
        checked={choice[name]}
        onChange={(event) => change({ [name]: event.target.checked })}
      />
      {label}
    </label>
  )

  const mode = (value: Choice['mode'], label: string) => (
    <label className="option">
      <input
        type="radio"
        name="mode"
        checked={choice.mode === value}
        onChange={() => change({ mode: value })}
      />
      {label}
    </label>
  )

  return (
    <>
      <fieldset>
        <legend>What to practise</legend>
        {toggle('flags', 'Flags')}
        {toggle('capitals', 'Capitals')}
      </fieldset>

      <fieldset>
        <legend>Also include</legend>
        {toggle('dependencies', 'Dependencies')}
        {toggle('unrecognised', 'Unrecognised or partly recognised')}
      </fieldset>

      <fieldset>
        <legend>Which places</legend>
        {mode('region', 'By region')}
        {mode('hand', 'Choose by hand')}
      </fieldset>

      {choice.mode === 'region' ? (
        <Regions places={places} choice={choice} onChange={change} />
      ) : (
        <PlacePicker
          places={availablePlaces(places, choice)}
          picked={choice.picked}
          onChange={(picked) => change({ picked })}
        />
      )}

      <Summary places={places} choice={choice} />
    </>
  )
}

function Regions({
  places,
  choice,
  onChange,
}: {
  places: Place[]
  choice: Choice
  onChange: (part: Partial<Choice>) => void
}) {
  const regions = [...new Set(places.map((place) => place.region))].sort()
  // Count what each region would add if it were on.
  const everywhere: Choice = { ...choice, mode: 'region', skippedRegions: [] }
  const askable = [
    ...new Set(possibleQuestions(places, everywhere).map((question) => question.place)),
  ]
  const skipped = choice.skippedRegions

  return (
    <fieldset>
      <legend>Regions</legend>
      {regions.map((region) => (
        <label key={region} className="option">
          <input
            type="checkbox"
            checked={!skipped.includes(region)}
            onChange={(event) =>
              onChange({
                skippedRegions: event.target.checked
                  ? skipped.filter((other) => other !== region)
                  : [...skipped, region],
              })
            }
          />
          {region}{' '}
          <span className="count">
            {askable.filter((place) => place.region === region).length}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

function Summary({ places, choice }: { places: Place[]; choice: Choice }) {
  const chosen = chosenPlaces(places, choice)
  const questions = possibleQuestions(places, choice)
  const asked = new Set(questions.map((question) => question.place)).size
  const silent = chosen.length - asked

  let text = `${count(asked, 'place')}, ${count(questions.length, 'question')}`
  if (!choice.flags && !choice.capitals) {
    text = 'Nothing to ask: tick Flags or Capitals.'
  } else if (chosen.length === 0) {
    text = `Nothing to ask: choose at least one ${choice.mode === 'region' ? 'region' : 'place'}.`
  } else if (questions.length === 0) {
    const noun = choice.mode === 'hand' ? 'picked place' : 'chosen place'
    text = `Nothing to ask: ${count(chosen.length, noun)} with no question of this kind.`
  }

  return (
    <div role="status" className="summary">
      <p>{text}</p>
      {choice.mode === 'hand' && silent > 0 && questions.length > 0 && (
        <p>{count(silent, 'picked place')} with no question to ask.</p>
      )}
    </div>
  )
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
