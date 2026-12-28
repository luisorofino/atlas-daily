import { useEffect } from 'react'
import { Link } from 'react-router'
import type { Account } from './account'
import Countdown from './Countdown'
import { formatDay, formatTime, nextStart, useGet, useSecondsLeft, type Summary } from './daily'
import Icon from './Icon'
import { kindOf } from './kinds'
import { texts } from './languages'
import { Failed, Loading } from './Notice'
import { challengeTint } from './tints'

/** The front page: every daily challenge, and how you are doing in each today. */
export default function DailyHome({ account }: { account: Account | null | undefined }) {
  if (account === undefined) {
    return <Loading>{texts().loadingSlow}</Loading>
  }
  // Another key loads the list again, for the player who has just logged in or out.
  return <Challenges key={account?.username} loggedIn={!!account} />
}

function Challenges({ loggedIn }: { loggedIn: boolean }) {
  const { data, error, reload } = useGet<Summary[]>('/daily')

  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />

  const t = texts().challenge
  // Just after midnight, one that you started before can still be of the day before.
  const today = data.map(({ day }) => day).sort().at(-1)!
  const isPending = ({ status }: Summary) => status === 'not started' || status === 'playing'
  const pending = data.filter(isPending)
  const groups = loggedIn
    ? [
        { title: t.toDo, challenges: pending },
        { title: t.done, challenges: data.filter((one) => !isPending(one)) },
      ]
    : [{ title: t.today, challenges: data }]
  return (
    <>
      <h1>{t.title}</h1>
      <p className="lead">{t.about}</p>
      <section className="today panel">
        <p className="today-count">
          <strong className={pending.length === 0 ? 'none' : undefined}>
            {pending.length || <Icon name="check" />}
          </strong>
          <span>
            <b>{loggedIn ? t.left(pending.length) : t.inTotal(data.length)}</b>
            {formatDay(today)}
          </span>
        </p>
        <NextOnes day={today} onNew={reload} />
      </section>
      {!loggedIn && <p className="join">{t.join}</p>}
      {groups
        .filter(({ challenges }) => challenges.length > 0)
        .map(({ title, challenges }) => (
          <section key={title} className="section">
            <h2>{title}</h2>
            <div className="challenges">
              {challenges.map((challenge) => (
                <ChallengeCard key={challenge.slug} challenge={challenge} loggedIn={loggedIn} />
              ))}
            </div>
          </section>
        ))}
    </>
  )
}

/** When the challenges of the next day start. Then it asks for them. */
function NextOnes({ day, onNew }: { day: string; onNew: () => void }) {
  const over = useSecondsLeft(day) === 0
  useEffect(() => {
    if (over) onNew()
    // Only when the time comes, not again whenever the page is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  const t = texts().challenge
  return (
    <div>
      <Countdown day={day} label={t.newIn} />
      <p className="count">{t.starts(nextStart(day))}</p>
    </div>
  )
}

/** One challenge. The whole card can be clicked, but only its name is the link. */
function ChallengeCard({ challenge, loggedIn }: { challenge: Summary; loggedIn: boolean }) {
  const { slug, name, description, kinds, status } = challenge
  const { score, length, seconds } = challenge
  const t = texts().challenge
  const isDone = loggedIn && (status === 'finished' || status === 'stopped')
  const progress = t.progress[status](score, length, formatTime(seconds))
  return (
    <section className={`challenge panel tinted ${challengeTint(slug)} ${isDone ? 'done' : ''}`}>
      <div className="kinds">
        {kinds.map((kind) => (
          <Icon key={kind} name={kindOf(kind).icon} />
        ))}
      </div>
      <h3>
        <Link to={`/daily/${slug}`}>{name}</Link>
      </h3>
      <p>{description}</p>
      <div className="challenge-foot">
        {loggedIn && <p className={`progress ${status}`}>{progress}</p>}
        <span className="go" aria-hidden="true">
          {loggedIn ? t.actions[status] : t.leaderboard}
          <Icon name="arrow" />
        </span>
      </div>
    </section>
  )
}
