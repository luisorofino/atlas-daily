import { useEffect, useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import { formatTime, type Answered, type DailyState } from './daily'
import { Ask, Choices } from './Question'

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
  const [answered, setAnswered] = useState<Answered>()
  const [error, setError] = useState('')
  // When the attempt started, on this device's clock. The one that counts is the
  // server's; this is only to show the time running.
  const [startedAt] = useState(() => Date.now() - daily.seconds * 1000)

  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const question = daily.question!
  const over = answered?.daily.status === 'finished'

  // Keyboard and screen reader users start each question from its heading.
  useEffect(() => heading.current?.focus(), [question.number])
  useEffect(() => {
    if (answered || error) next.current?.focus({ preventScroll: true })
  }, [answered, error])

  async function choose(choice: string) {
    setChosen(choice)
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
    <div className="round playing">
      <div className="round-top">
        <h2 ref={heading} tabIndex={-1} aria-describedby="prompt">
          Question {question.number} of {daily.length}
        </h2>
        <p>Score {answered?.daily.score ?? daily.score}</p>
        <Clock startedAt={startedAt} stopped={over ? answered.daily.seconds : undefined} />
      </div>

      <Ask {...question} />

      <div className="reply">
        <Choices
          options={question.options}
          chosen={chosen}
          answer={answered?.answer}
          onChoose={choose}
        />
        <div className="feedback">
          {/* Always on the page, so screen readers notice when text arrives. */}
          <div role="status">
            {error}
            {answered &&
              (answered.right
                ? '✓ Right!'
                : `✗ Wrong. The answer is ${answered.answer}.`)}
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
