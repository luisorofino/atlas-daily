import { Link } from 'react-router'
import Avatar from './Avatar'
import { formatTime, type Ranking } from './daily'
import { texts } from './languages'

/** The rows of a leaderboard, of a daily or of a quiz. */
export default function RankingTable({ rows }: { rows: Ranking['rows'] }) {
  const t = texts().days
  if (rows.length === 0) return null
  return (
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
        {rows.map((row) => (
          // Display names are unique.
          <tr key={row.name} className={row.you ? 'you' : undefined}>
            <td>
              <span className={`medal medal-${row.place}`}>{row.place}</span>
            </td>
            <td>
              <div className="player">
                <Avatar name={row.name} />
                <span>
                  {row.player ? <Link to={`/players/${row.player}`}>{row.name}</Link> : row.name}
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
  )
}
