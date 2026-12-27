import { useState } from 'react'
import { addDays, formatDay, useGet, type Ranking } from './daily'
import { texts } from './languages'
import RankingTable from './RankingTable'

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
      {data && <RankingTable rows={data.rows} />}
    </section>
  )
}

function summary({ day, players }: Ranking): string {
  const t = texts().days
  return `${formatDay(day)}. ${players === 0 ? t.nobody : t.players(players)}`
}
