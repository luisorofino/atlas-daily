import { useEffect, useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import { formatTime, type Answered, type DailyQuestion, type DailyState } from './daily'
import Icon from './Icon'
import { texts } from './languages'
import MapQuestion from './MapQuestion'
import PlacesLoader from './PlacesLoader'
import { Ask, Choices } from './Question'
import { Feedback, RoundTop } from './RoundParts'
import StopDaily from './StopDaily'
import TypedAnswer from './TypedAnswer'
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
  const t = texts().round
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

  // Keyboard and screen reader users start each question from its heading. When typing,
  // TypedAnswer takes the focus instead, so you can start writing at once.
  useEffect(() => {
    if (!question.typed) heading.current?.focus()
  }, [question.number, question.typed])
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
      <RoundTop
        heading={heading}
        number={question.number}
        length={daily.length}
        score={answered?.daily.score ?? daily.score}
        answered={answered !== undefined}
        clock={
          <Clock startedAt={startedAt} stopped={over ? answered.daily.seconds : undefined} />
        }
        stop={
          !over && (
            <StopDaily
              day={daily.day}
              path={path}
              onStopped={onChange}
              onLoggedOut={onLoggedOut}
            />
          )
        }
      />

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
        ) : question.typed ? (
          <TypedAnswer
            key={question.number}
            verdict={answered && { text: chosen!, right: answered.right }}
            onAnswer={(text) => {
              // A second click, while the first answer is on its way.
              if (chosen === undefined) choose(text)
            }}
          />
        ) : (
          <Choices
            options={question.options}
            chosen={chosen}
            answer={answered?.answer}
            onChoose={choose}
          />
        )}
        <Feedback
          right={answered?.right}
          text={answered ? feedback(question, answered, chosen, picked) : error}
          button={error ? t.continue : over ? t.seeResult : t.next}
          next={next}
          onNext={() => (answered ? show(answered.daily) : tryAgain())}
        />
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
      <Icon name="clock" />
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
  if (!place) return <p role="alert">{texts().round.placeMissing}</p>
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
  { kind, place, typed }: DailyQuestion,
  { right, answer }: Answered,
  chosen?: string,
  picked?: string,
): string {
  const t = texts().round
  // The proper spelling, or the full name after a shortcut such as "USA".
  if (right) return typed && chosen !== answer ? `${t.right} ${answer}.` : t.right
  return kind === 'map' ? t.wrongOnMap(place!, picked) : t.wrong(answer)
}
