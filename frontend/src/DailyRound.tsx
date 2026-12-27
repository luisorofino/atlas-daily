import { useEffect, useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import { formatTime, type Answered, type DailyQuestion, type DailyState } from './daily'
import MapQuestion from './MapQuestion'
import PlacesLoader from './PlacesLoader'
import { Ask, Choices } from './Question'
import StopDaily from './StopDaily'
import type { Place } from './usePlaces'

/** Asks the questions one at a time. The backend checks every answer. */
export default function DailyRound({
  daily,
  path,
  onChange,
  onLoggedOut,
}: {
  daily: DailyState
  path: string
  onChange: (daily: DailyState) => void
  onLoggedOut: () => void
}) {
  const [chosen, setChosen] = useState<string>()
  // The name of the place clicked on the map, where what is sent is its code.
  const [picked, setPicked] = useState<string>()
  const [answered, setAnswered] = useState<Answered>()
  const [error, setError] = useState('')
  // When the attempt started, on this device's clock. The one that counts is the
  // server's; this is only to show the time running.
  const [startedAt] = useState(() => Date.now() - daily.seconds * 1000)

  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const question = daily.question!
  const over = answered?.daily.status === 'finished'
  const onMap = question.kind === 'map'

  // Keyboard and screen reader users start each question from its heading.
  useEffect(() => heading.current?.focus(), [question.number])
  useEffect(() => {
    if (answered || error) next.current?.focus({ preventScroll: true })
  }, [answered, error])

  async function choose(choice: string, name?: string) {
    setChosen(choice)
    setPicked(name)
    try {
      const { number } = question
      const data = { day: daily.day, number, choice }
      setAnswered(await send<Answered>('POST', `${path}/answers`, data))
    } catch (problem) {
      if (problem instanceof LoggedOut) return onLoggedOut()
      setError((problem as Error).message)
    }
  }

  function show(state: DailyState) {
    setChosen(undefined)
    setAnswered(undefined)
    setError('')
    onChange(state)
    // After an error it can be the same question again, which the effect doesn't notice.
    heading.current?.focus()
  }

  // The answer may have been saved although we never heard back. The backend knows.
  async function tryAgain() {
    try {
      show(await send<DailyState>('GET', path))
    } catch (problem) {
      setError((problem as Error).message)
    }
  }

  return (
    // Side by side on a wide screen, except for the map, which needs all the width.
    <div className={onMap ? 'round' : 'round playing'}>
      <div className="round-top">
        <h2 ref={heading} tabIndex={-1} aria-describedby="prompt">
          Question {question.number} of {daily.length}
        </h2>
        <p>Score {answered?.daily.score ?? daily.score}</p>
        <Clock startedAt={startedAt} stopped={over ? answered.daily.seconds : undefined} />
        {!over && (
          <StopDaily
            day={daily.day}
            path={path}
            onStopped={onChange}
            onLoggedOut={onLoggedOut}
          />
        )}
      </div>

      <Ask {...question} />

      <div className="reply">
        {onMap ? (
          <PlacesLoader>
            {(places) => (
              <OnTheMap
                places={places}
                question={question}
                chosen={chosen}
                answered={answered}
                onChoose={choose}
              />
            )}
          </PlacesLoader>
        ) : (
          <Choices
            options={question.options}
            chosen={chosen}
            answer={answered?.answer}
            onChoose={choose}
          />
        )}
        <div className="feedback">
          {/* Always on the page, so screen readers notice when text arrives. */}
          <div role="status">
            {error}
            {answered && feedback(question, answered, picked)}
          </div>
          {(answered || error) && (
            <p>
              <button
                ref={next}
                type="button"
                className="primary"
                onClick={() => (answered ? show(answered.daily) : tryAgain())}
              >
                {error ? 'Continue' : over ? 'See result' : 'Next'}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function Clock({ startedAt, stopped }: { startedAt: number; stopped?: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = stopped ?? Math.max(0, Math.floor((now - startedAt) / 1000))
  // role="timer" isn't read out loud every second.
  return (
    <p role="timer" className="clock">
      {formatTime(seconds)}
    </p>
  )
}

/** The map, with every category of places on it. */
function OnTheMap({
  places,
  question,
  chosen,
  answered,
  onChoose,
}: {
  places: Place[]
  question: DailyQuestion
  chosen: string | undefined
  answered: Answered | undefined
  onChoose: (code: string, name?: string) => void
}) {
  // The name is the question, so knowing which place it is gives nothing away.
  const place = places.find(({ name }) => name === question.place)
  if (!place) return <p role="alert">This place is missing. Reload the page.</p>
  return (
    <MapQuestion
      place={place}
      pool={places}
      number={question.number}
      picked={chosen}
      answered={answered !== undefined}
      onPick={(picked) =>
        onChoose(picked, places.find(({ code }) => code === picked)?.name)
      }
    />
  )
}

function feedback(
  { kind, place }: DailyQuestion,
  { right, answer }: Answered,
  picked?: string,
): string {
  if (right) return '✓ Right!'
  if (kind === 'map') {
    return `✗ Wrong.${picked ? ` You picked ${picked}.` : ''} ${place} is marked on the map.`
  }
  return `✗ Wrong. The answer is ${answer}.`
}
