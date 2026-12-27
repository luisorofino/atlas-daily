import { useEffect } from 'react'
import { Link } from 'react-router'
import type { Account } from './account'
import Countdown from './Countdown'
import { formatDay, formatTime, nextStart, useGet, useSecondsLeft, type Summary } from './daily'
import DayNight from './DayNight'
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

  // Just after midnight, one that you started before can still be of the day before.
  const today = data.map(({ day }) => day).sort().at(-1)!
  return (
    <>
      <Today day={today} onNew={reload} />
      {!loggedIn && (
        <p className="join">{texts().challenge.join}</p>
      )}
      <div className="challenges">
        {data.map((challenge) => (
          <ChallengeCard key={challenge.slug} challenge={challenge} loggedIn={loggedIn} />
        ))}
      </div>
    </>
  )
}

/** The date and the countdown, over a map of where it is night. */
function Today({ day, onNew }: { day: string; onNew: () => void }) {
  const over = useSecondsLeft(day) === 0
  useEffect(() => {
    if (over) onNew()
    // Only when the time comes, not again whenever the page is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  return (
    <section className="today">
      <DayNight />
      <div>
        <h1>{formatDay(day)}</h1>
        <Countdown day={day} />
        <p className="today-note">
          {/* Underlined like the two lines on the map, so it is also its key. */}
          {texts().challenge.starts(nextStart(day))}
        </p>
      </div>
    </section>
  )
}

/** One challenge. The whole card can be clicked, but only its name is the link. */
function ChallengeCard({ challenge, loggedIn }: { challenge: Summary; loggedIn: boolean }) {
  const { slug, name, description, kinds, status } = challenge
  const { score, length, seconds } = challenge
  const t = texts().challenge
  const progress = t.progress[status](score, length, formatTime(seconds))
  return (
    <section className={`challenge panel tinted ${challengeTint(slug)}`}>
      <div className="kinds">
        {kinds.map((kind) => (
          <Icon key={kind} name={kindOf(kind).icon} />
        ))}
      </div>
      <h2>
        <Link to={`/daily/${slug}`}>{name}</Link>
      </h2>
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
