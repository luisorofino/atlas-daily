import { useEffect, useState, type ReactNode } from 'react'
import HowMany from './HowMany'
import Icon from './Icon'
import { texts } from './languages'
import Option from './Option'
import PlacePicker from './PlacePicker'
import PlacesLoader from './PlacesLoader'
import {
  availablePlaces,
  chosenPlaces,
  loadChoice,
  possibleQuestions,
  saveChoice,
  type Choice,
  type Question,
} from './practice'
import { makeRound, type MultipleChoice } from './questions'
import Round from './Round'
import type { Place } from './usePlaces'

export default function Practice() {
  return (
    <>
      <h1>{texts().practice}</h1>
      <PlacesLoader>{(places) => <Game places={places} />}</PlacesLoader>
    </>
  )
}

/** Shows the setup page, or the round being played. Rounds are not stored. */
function Game({ places }: { places: Place[] }) {
  const [choice, setChoice] = useState(loadChoice)
  useEffect(() => saveChoice(choice), [choice])
  // The number tells React that a new round starts from scratch.
  const [round, setRound] = useState<{ number: number; questions: MultipleChoice[] }>()
  const [returned, setReturned] = useState(false)

  function start(questions: Question[], howMany: Choice['howMany']) {
    const pool = availablePlaces(places, choice)
    setRound({
      number: (round?.number ?? 0) + 1,
      questions: makeRound(questions, pool, howMany, Math.random),
    })
  }
  const startNew = () => start(possibleQuestions(places, choice), choice.howMany)

  if (round) {
    return (
      <Round
        key={round.number}
        questions={round.questions}
        places={places}
        // The map always has the countries: without them there would be no borders.
        onMap={availablePlaces(places, { ...choice, countries: true })}
        typed={choice.answerWith === 'text'}
        onPlayAgain={startNew}
        onPractise={(mistakes) => start(mistakes, 'all')}
        onLeave={() => {
          setRound(undefined)
          setReturned(true)
        }}
      />
    )
  }

  return (
    <Setup
      places={places}
      choice={choice}
      onChoice={setChoice}
      onStart={startNew}
      focusStart={returned}
    />
  )
}

function Setup({
  places,
  choice,
  onChoice,
  onStart,
  focusStart,
}: {
  places: Place[]
  choice: Choice
  onChoice: (choice: Choice) => void
  onStart: () => void
  focusStart: boolean
}) {
  const t = texts().setup
  const change = (part: Partial<Choice>) => onChoice({ ...choice, ...part })

  // An option that is on or off.
  const toggle = (
    name: 'flags' | 'capitals' | 'map' | 'shapes' | 'countries' | 'dependencies' | 'unrecognised',
    text: ReactNode,
    look: string,
  ) => (
    <Option
      type="checkbox"
      look={look}
      checked={choice[name]}
      onChange={(checked) => change({ [name]: checked })}
    >
      {text}
    </Option>
  )

  // An option of which only one can be on.
  const pick = <Name extends 'mode' | 'answerWith'>(
    name: Name,
    value: Choice[Name],
    text: string,
  ) => (
    <Option
      type="radio"
      group={name}
      look="chip"
      checked={choice[name] === value}
      onChange={() => change({ [name]: value })}
    >
      {text}
    </Option>
  )

  return (
    <div className="setup">
      <div className="setup-options panel">
        <fieldset className="tiles">
          <legend>{t.what}</legend>
          {toggle('flags', <><Icon name="flag" />{t.flags}</>, 'tile tinted yellow')}
          {toggle('capitals', <><Icon name="capital" />{t.capitals}</>, 'tile tinted pink')}
          {toggle('map', <><Icon name="pin" />{t.map}</>, 'tile tinted green')}
          {toggle('shapes', <><Icon name="shape" />{t.shapes}</>, 'tile tinted orange')}
        </fieldset>

        <fieldset>
          <legend>{t.how}</legend>
          {pick('answerWith', 'options', t.options)}
          {pick('answerWith', 'text', t.typed)}
        </fieldset>

        <HowMany
          value={choice.howMany}
          most={possibleQuestions(places, choice).length}
          onChange={(howMany) => change({ howMany })}
        />

        <fieldset>
          <legend>{t.include}</legend>
          {toggle('countries', texts().countries, 'chip')}
          {toggle('dependencies', texts().dependencies, 'chip')}
          {toggle('unrecognised', texts().unrecognised, 'chip')}
        </fieldset>

        <fieldset>
          <legend>{t.which}</legend>
          {pick('mode', 'region', t.byRegion)}
          {pick('mode', 'hand', t.byHand)}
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
      </div>

      <Summary
        places={places}
        choice={choice}
        onStart={onStart}
        focusStart={focusStart}
      />
    </div>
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
      <legend>{texts().setup.regions}</legend>
      {regions.map((region) => (
        <Option
          key={region}
          type="checkbox"
          look="chip"
          checked={!skipped.includes(region)}
          onChange={(checked) =>
            onChange({
              skippedRegions: checked
                ? skipped.filter((other) => other !== region)
                : [...skipped, region],
            })
          }
        >
          {texts().regions[region] ?? region}{' '}
          <span className="count">
            {askable.filter((place) => place.region === region).length}
          </span>
        </Option>
      ))}
    </fieldset>
  )
}

function Summary({
  places,
  choice,
  onStart,
  focusStart,
}: {
  places: Place[]
  choice: Choice
  onStart: () => void
  focusStart: boolean
}) {
  const chosen = chosenPlaces(places, choice)
  const questions = possibleQuestions(places, choice)
  const asked = new Set(questions.map((question) => question.place)).size
  const silent = chosen.length - asked

  const t = texts().setup
  let text = t.summary(asked, questions.length)
  if (!choice.flags && !choice.capitals && !choice.map && !choice.shapes) {
    text = t.tickSomething
  } else if (!choice.countries && !choice.dependencies && !choice.unrecognised) {
    text = t.tickCategory
  } else if (chosen.length === 0) {
    text = choice.mode === 'region' ? t.chooseRegion : t.choosePlace
  } else if (questions.length === 0) {
    text = (choice.mode === 'hand' ? t.noneByHand : t.noneInRegions)(chosen.length)
  }

  return (
    <div className="summary panel">
      <div role="status">
        <p>{text}</p>
        {choice.mode === 'hand' && silent > 0 && questions.length > 0 && (
          <p>{t.silent(silent)}</p>
        )}
      </div>
      {/* After a round, focus comes back here so Enter starts another. */}
      <button
        type="button"
        className="primary big"
        disabled={questions.length === 0}
        autoFocus={focusStart}
        onClick={onStart}
      >
        {t.start}
      </button>
    </div>
  )
}
