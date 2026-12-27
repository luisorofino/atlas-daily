import { useEffect, useRef } from 'react'
import Countdown from './Countdown'
import { formatTime, useSecondsLeft, type DailyState, type Reviewed } from './daily'
import { texts } from './languages'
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
  const t = texts().result
  const over = useSecondsLeft(daily.day) === 0
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <div className={`score panel tinted ${challengeTint(daily.slug)}`}>
      <h2 ref={heading} tabIndex={-1}>
        {daily.status === 'stopped'
          ? t.stopped(daily.score)
          : t.scoreInTime(daily.score, daily.length, formatTime(daily.seconds))}
      </h2>
      <Pips results={daily.review.map(({ right, choice }) => (choice ? right : null))} />
      {over ? (
        <button type="button" className="primary" onClick={onNew}>
          {texts().challenge.goToNew}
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
      <h2>{texts().result.answers}</h2>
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
  const t = texts().result
  if (right) return t.right
  return choice === null ? t.notAnswered : `✗ ${t.youAnswered(choice)}`
}
