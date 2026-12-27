import { useState } from 'react'
import Avatar from './Avatar'
import { addDays, formatDay, formatTime, useGet, type Ranking } from './daily'
import { texts } from './languages'

/** The ranking of today or yesterday. */
export default function Leaderboard({ path, today }: { path: string; today: string }) {
  const t = texts().days
  const [day, setDay] = useState(today)
  const { data, error } = useGet<Ranking>(`${path}/leaderboard?day=${day}`)
  const yesterday = addDays(today, -1)

  return (
    <section className="panel">
      <div className="panel-top">
        <h2>{texts().challenge.leaderboard}</h2>
        <div className="segmented" role="group" aria-label={t.day}>
          <button type="button" aria-pressed={day === today} onClick={() => setDay(today)}>
            {t.today}
          </button>
          <button
            type="button"
            aria-pressed={day === yesterday}
            onClick={() => setDay(yesterday)}
          >
            {t.yesterday}
          </button>
        </div>
      </div>
      <p role="status" className="count">
        {error ?? (data ? summary(data) : texts().loading)}
      </p>
        {data && data.rows.length > 0 && (
          <table className="ranking">
            <thead>
              <tr>
                <th scope="col">{t.place}</th>
                <th scope="col">{t.player}</th>
                <th scope="col">{t.right}</th>
                <th scope="col">{t.time}</th>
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
                        {row.you && ` ${t.you}`}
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
  const t = texts().days
  return `${formatDay(day)}. ${players === 0 ? t.nobody : t.players(players)}`
}
