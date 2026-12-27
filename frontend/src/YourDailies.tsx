import { Link } from 'react-router'
import { useGet, type PastDays, type Summary } from './daily'
import { texts } from './languages'
import { challengeTint } from './tints'

/** The streak in every challenge, for the profile. */
export default function YourDailies() {
  const { data } = useGet<Summary[]>('/daily')
  if (!data) return null // the profile is useful without it
  return (
    <div className="streaks">
      {data.map((challenge) => (
        <Streak key={challenge.slug} challenge={challenge} />
      ))}
    </div>
  )
}

function Streak({ challenge: { slug, name } }: { challenge: Summary }) {
  const { data } = useGet<PastDays>(`/daily/${slug}/history`)
  return (
    <section className={`panel tinted ${challengeTint(slug)}`}>
      <h2>
        <Link to={`/daily/${slug}`}>{name}</Link>
      </h2>
      <dl>
        <div>
          <dt>{texts().days.streak}</dt>
          <dd>{data?.streak ?? '–'}</dd>
        </div>
        <div>
          <dt>{texts().days.bestStreak}</dt>
          <dd>{data?.best_streak ?? '–'}</dd>
        </div>
      </dl>
    </section>
  )
}
