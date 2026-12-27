import { useState } from 'react'
import Avatar from './Avatar'
import { addDays, formatDay, formatTime, useGet, type Ranking } from './daily'

/** The ranking of today or yesterday. */
export default function Leaderboard({ path, today }: { path: string; today: string }) {
  const [day, setDay] = useState(today)
  const { data, error } = useGet<Ranking>(`${path}/leaderboard?day=${day}`)
  const yesterday = addDays(today, -1)

  return (
    <section className="panel">
      <div className="panel-top">
        <h2>Leaderboard</h2>
        <div className="segmented" role="group" aria-label="Day">
          <button type="button" aria-pressed={day === today} onClick={() => setDay(today)}>
            Today
          </button>
          <button
            type="button"
            aria-pressed={day === yesterday}
            onClick={() => setDay(yesterday)}
          >
            Yesterday
          </button>
        </div>
      </div>
      <p role="status" className="count">
        {error ?? (data ? summary(data) : 'Loading…')}
      </p>
        {data && data.rows.length > 0 && (
          <table className="ranking">
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Player</th>
                <th scope="col">Right</th>
                <th scope="col">Time</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                // Display names are unique.
                <tr key={row.name} className={row.you ? 'you' : undefined}>
                  <td>
                    <span className={`medal medal-${row.place}`}>{row.place}</span>
                  </td>
                  <td>
                    <div className="player">
                      <Avatar name={row.name} />
                      <span>
                        {row.name}
                        {row.you && ' (you)'}
                      </span>
                    </div>
                  </td>
                  <td>{row.score}</td>
                  <td>{formatTime(row.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  )
}

function summary({ day, players }: Ranking): string {
  if (players === 0) return `${formatDay(day)}. Nobody has finished it yet.`
  return `${formatDay(day)}. ${players} ${players === 1 ? 'player' : 'players'}.`
}
