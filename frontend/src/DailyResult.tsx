import { useEffect, useRef } from 'react'
import Countdown from './Countdown'
import { formatTime, useSecondsLeft, type DailyState, type Reviewed } from './daily'

/** The score, and every question with its answer. */
export default function DailyResult({
  daily,
  onNew,
}: {
  daily: DailyState
  // To play the next daily, once there is one.
  onNew: () => void
}) {
  const over = useSecondsLeft(daily.day) === 0
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <div className="round result">
      <h2 ref={heading} tabIndex={-1}>
        {daily.status === 'stopped'
          ? `You stopped with ${daily.score} right`
          : `You got ${daily.score} of ${daily.length} in ${formatTime(daily.seconds)}`}
      </h2>
      {over ? (
        <p>
          <button type="button" className="primary" onClick={onNew}>
            Go to the new daily
          </button>
        </p>
      ) : (
        <Countdown day={daily.day} />
      )}

      <section className="band">
        <h3>Answers</h3>
        <ul className="mistakes">
          {daily.review.map((question) => (
            <li key={question.number}>
              <img src={`/flags/${question.flag}.svg`} alt="" />
              <div>
                {about(question)}
                <strong>{question.answer}</strong>
                <div className={question.right ? 'was-right' : 'was-wrong'}>
                  {verdict(question)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function about({ kind, place }: Reviewed): string {
  if (kind === 'flag') return 'This flag: '
  if (kind === 'map') return 'On the map: '
  return `Capital of ${place}: `
}

function verdict({ right, choice }: Reviewed): string {
  if (right) return '✓ Right'
  return choice === null ? '✗ Not answered' : `✗ You answered ${choice}`
}
