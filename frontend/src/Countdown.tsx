import { formatTime, useSecondsLeft } from './daily'

/** The time left until the next daily, going down. */
export default function Countdown({ day }: { day: string }) {
  const left = useSecondsLeft(day)
  if (left === 0) return null
  return (
    <p className="countdown">
      Next daily in{' '}
      {/* role="timer" isn't read out loud every second. */}
      <strong role="timer">{formatTime(left)}</strong>
    </p>
  )
}
