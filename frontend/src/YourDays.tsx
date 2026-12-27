import { formatDay, formatTime, useGet, type PastDays } from './daily'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

/** The streak and the last days of the player who is logged in. */
export default function YourDays({ path }: { path: string }) {
  const { data, error } = useGet<PastDays>(`${path}/history`)

  return (
    <section className="band">
      <h2>Your days</h2>
      <div>
        {!data && <p role="status">{error ?? 'Loading…'}</p>}
        {data && (
          <p>
            Streak: <strong>{days(data.streak)}</strong>. Your best: {days(data.best_streak)}
            .
          </p>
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
              {data.days.map(({ day, score, length, seconds }) => (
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
      </div>
    </section>
  )
}
