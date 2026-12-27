import { useEffect, useRef } from 'react'
import Countdown from './Countdown'
import { formatTime, useSecondsLeft, type DailyState, type Reviewed } from './daily'
import Pips from './Pips'
import { Review, Reviews } from './Reviews'
import { challengeTint } from './tints'

/** The score, and what comes next. */
export function DailyScore({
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
    <div className={`score panel tinted ${challengeTint(daily.slug)}`}>
      <h2 ref={heading} tabIndex={-1}>
        {daily.status === 'stopped'
          ? `You stopped with ${daily.score} right`
          : `You got ${daily.score} of ${daily.length} in ${formatTime(daily.seconds)}`}
      </h2>
      <Pips results={daily.review.map(({ right, choice }) => (choice ? right : null))} />
      {over ? (
        <button type="button" className="primary" onClick={onNew}>
          Go to the new daily
        </button>
      ) : (
        <Countdown day={daily.day} />
      )}
    </div>
  )
}

/** Every question with its answer. */
export function DailyAnswers({ review }: { review: Reviewed[] }) {
  return (
    <section className="section">
      <h2>Answers</h2>
      <Reviews>
        {review.map((question) => (
          <Review key={question.number} {...question}>
            {verdict(question)}
          </Review>
        ))}
      </Reviews>
    </section>
  )
}

function verdict({ right, choice }: Reviewed): string {
  if (right) return '✓ Right'
  return choice === null ? '✗ Not answered' : `✗ You answered ${choice}`
}
