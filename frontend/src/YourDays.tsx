import { useState } from 'react'
import { addDays, formatDay, formatTime, useGet, type PastDays } from './daily'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const FEW = 5

/** The streak and the last days of the player who is logged in. */
export default function YourDays({ path, today }: { path: string; today: string }) {
  const { data, error } = useGet<PastDays>(`${path}/history`)
  const [all, setAll] = useState(false)

  return (
    <section className="panel">
      <div className="panel-top">
        <h2>Your days</h2>
      </div>
      {!data && <p role="status">{error ?? 'Loading…'}</p>}
      {data && (
        <>
          <p className="streak">
            Streak: <strong>{days(data.streak)}</strong>
            <span className="count">Your best: {days(data.best_streak)}</span>
          </p>
          <Week played={data.days} today={today} />
        </>
      )}
      {data && data.days.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Right</th>
              <th scope="col">Time</th>
            </tr>
          </thead>
          <tbody>
            {data.days
              .slice(0, all ? undefined : FEW)
              .map(({ day, score, length, seconds }) => (
                <tr key={day}>
                  <td>{formatDay(day)}</td>
                  <td>
                    {score} of {length}
                  </td>
                  <td>{seconds === null ? 'Not finished' : formatTime(seconds)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
      {data && !all && data.days.length > FEW && (
        <button type="button" onClick={() => setAll(true)}>
          Show older days
        </button>
      )}
    </section>
  )
}

/** The last seven days at a glance. The table below says the same in words. */
function Week({ played, today }: { played: PastDays['days']; today: string }) {
  const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => addDays(today, -ago))
  return (
    <div className="week" aria-hidden="true">
      {week.map((day) => {
        const result = played.find((other) => other.day === day)
        const finished = result && result.seconds !== null
        return (
          <span key={day} className={finished ? 'finished' : undefined}>
            {formatDay(day).slice(0, 2)}
            <b>{finished ? result.score : '–'}</b>
          </span>
        )
      })}
    </div>
  )
}
