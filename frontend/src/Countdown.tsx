import { formatTime, useSecondsLeft } from './daily'
import { texts } from './languages'

/** The time left until the next daily, going down. */
export default function Countdown({
  day,
  label = texts().challenge.nextIn,
}: {
  day: string
  label?: string
}) {
  const left = useSecondsLeft(day)
  if (left === 0) return null
  return (
    <p className="countdown">
      {label}{' '}
      {/* role="timer" isn't read out loud every second. */}
      <strong role="timer">{formatTime(left)}</strong>
    </p>
  )
}
