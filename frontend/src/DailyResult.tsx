import { useEffect, useRef } from 'react'
import { formatTime, nextStart, useIsOver, type DailyState } from './daily'

/** The score, and every question with its answer. */
export default function DailyResult({
  daily,
  onNew,
}: {
  daily: DailyState
  // To play the next daily, once there is one.
  onNew: () => void
}) {
  const over = useIsOver(daily.day)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <div className="round result">
      <h2 ref={heading} tabIndex={-1}>
        You got {daily.score} of {daily.length} in {formatTime(daily.seconds)}
      </h2>
      {over ? (
        <p>
          <button type="button" className="primary" onClick={onNew}>
            Go to the new daily
          </button>
        </p>
      ) : (
        <p>The next one starts at {nextStart(daily.day)}, your time.</p>
      )}

      <section className="band">
        <h3>Answers</h3>
        <ul className="mistakes">
          {daily.review.map(({ number, kind, place, flag, choice, answer, right }) => (
            <li key={number}>
              <img src={`/flags/${flag}.svg`} alt="" />
              <div>
                {kind === 'flag' ? 'This flag: ' : `Capital of ${place}: `}
                <strong>{answer}</strong>
                <div className={right ? 'was-right' : 'was-wrong'}>
                  {right ? '✓ Right' : `✗ You answered ${choice}`}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
