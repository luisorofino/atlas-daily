import { Link, useParams } from 'react-router'
import type { Account } from './account'
import Avatar from './Avatar'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import { language, texts } from './languages'
import ManagePlayer from './ManagePlayer'
import { Failed, Loading } from './Notice'
import { challengeTint } from './tints'

// What the backend sends. The same names are in backend/app/players.py.
type DailyStats = {
  slug: string
  name: string
  length: number
  days: number
  streak: number
  best_streak: number
  average: number | null
  best: { score: number; seconds: number } | null
}

type Player = {
  name: string
  you: boolean
  // Only for the admin.
  can_manage?: boolean
  dailies: DailyStats[]
  quizzes: number
  results: {
    slug: string
    title: string
    found: number
    answers: number
    seconds: number
    place: number
  }[]
  made: { slug: string; title: string }[]
}

/** The profile of a player, as every other player sees it. */
export default function PlayerPage({ account }: { account: Account | null | undefined }) {
  const { id = '' } = useParams()
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  if (account === null) {
    return (
      <div className="notice">
        <p>{texts().player.logIn}</p>
        <Link to="/account">{texts().logIn}</Link>
      </div>
    )
  }
  return <Profile id={id} />
}

function Profile({ id }: { id: string }) {
  const t = texts().player
  const { data: player, error, reload } = useGet<Player>(`/players/${encodeURIComponent(id)}`)
  if (!player) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />
  const { name, you, dailies, quizzes, results, made } = player

  return (
    <div className="profile">
      <div className="you-top">
        <Avatar name={name} />
        <h1>{name}</h1>
      </div>
      {you && (
        <p>
          {t.you} <Link to="/account">{t.yourAccount}</Link>
        </p>
      )}

      <section className="section">
        <h2>{t.dailies}</h2>
        <div className="streaks">
          {dailies.map((challenge) => (
            <DailyCard key={challenge.slug} challenge={challenge} />
          ))}
        </div>
      </section>

      <section className="section">
        <h2>
          {t.quizzes} <span className="count">{quizzes}</span>
        </h2>
        {results.length === 0 ? <p className="count">{t.noResults}</p> : <Results rows={results} />}
      </section>

      {made.length > 0 && (
        <section className="section">
          <h2>
            {t.made} <span className="count">{made.length}</span>
          </h2>
          <ul className="made">
            {made.map(({ slug, title }) => (
              <li key={slug}>
                <Icon name="list" />
                <Link to={`/quizzes/${slug}`}>{title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {player.can_manage && <ManagePlayer id={id} name={name} onChanged={reload} />}
    </div>
  )
}

function DailyCard({ challenge }: { challenge: DailyStats }) {
  const t = texts().player
  const { days } = texts()
  const { slug, name, length, best, average } = challenge
  const digits = { maximumFractionDigits: 1 }
  const facts = [
    [t.days, String(challenge.days)],
    [t.average, average === null ? '–' : average.toLocaleString(language().locale, digits)],
    [t.best, best ? `${days.score(best.score, length)}, ${formatTime(best.seconds)}` : '–'],
  ]
  return (
    <section className={`panel tinted ${challengeTint(slug)}`}>
      <h3>{name}</h3>
      <dl>
        <div>
          <dt>{days.streak}</dt>
          <dd>{challenge.streak}</dd>
        </div>
        <div>
          <dt>{days.bestStreak}</dt>
          <dd>{challenge.best_streak}</dd>
        </div>
      </dl>
      <dl className="small-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Results({ rows }: { rows: Player['results'] }) {
  const t = texts().days
  return (
    <div className="panel">
      <table className="ranking results">
        <thead>
          <tr>
            <th scope="col">{t.place}</th>
            <th scope="col">{texts().player.quiz}</th>
            <th scope="col">{t.right}</th>
            <th scope="col">{t.time}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ slug, title, found, answers, seconds, place }) => (
            <tr key={slug}>
              <td>
                <span className={`medal medal-${place}`}>{place}</span>
              </td>
              <td>
                <div className="player">
                  <Link to={`/quizzes/${slug}`}>{title}</Link>
                </div>
              </td>
              <td>
                {found}/{answers}
              </td>
              <td>{formatTime(seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
