import { useEffect } from 'react'
import { Link } from 'react-router'
import type { Account } from './account'
import Countdown from './Countdown'
import { formatTime, useGet, useSecondsLeft, type Summary } from './daily'

/** Every daily challenge, and how you are doing in each today. */
export default function DailyHome({ account }: { account: Account | null | undefined }) {
  if (account === undefined) {
    return (
      <p role="status" className="notice">
        Loading… If the server was asleep, this can take about a minute.
      </p>
    )
  }
  // Another key loads the list again, for the player who has just logged in or out.
  return <Challenges key={account?.username} loggedIn={!!account} />
}

function Challenges({ loggedIn }: { loggedIn: boolean }) {
  const { data, error, reload } = useGet<Summary[]>('/daily')

  if (!data) {
    return error ? (
      <div role="alert" className="notice">
        <p>{error}</p>
        <button type="button" className="primary" onClick={reload}>
          Try again
        </button>
      </div>
    ) : (
      <p role="status" className="notice">
        Loading…
      </p>
    )
  }

  // Just after midnight, one that you started before can still be of the day before.
  const today = data.map(({ day }) => day).sort().at(-1)!
  return (
    <>
      <h1>Daily</h1>
      <NextDaily day={today} onNew={reload} />
      {!loggedIn && (
        <p>
          <Link to="/account">Log in</Link> or <Link to="/signup">sign up</Link> to play.
        </p>
      )}
      {data.map((challenge) => (
        <section key={challenge.slug} className="band">
          <h2>
            <Link to={`/daily/${challenge.slug}`}>{challenge.name}</Link>
          </h2>
          <div>
            <p>{challenge.description}</p>
            {loggedIn && <p className="count">{progress(challenge)}</p>}
          </div>
        </section>
      ))}
    </>
  )
}

function NextDaily({ day, onNew }: { day: string; onNew: () => void }) {
  const over = useSecondsLeft(day) === 0
  useEffect(() => {
    if (over) onNew()
    // Only when the time comes, not again whenever the page is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])
  return <Countdown day={day} />
}

function progress({ status, score, length, seconds }: Summary): string {
  switch (status) {
    case 'not started':
      return 'Not played yet'
    case 'playing':
      return 'Started: the clock is running'
    case 'finished':
      return `✓ ${score} of ${length} in ${formatTime(seconds)}`
    case 'stopped':
      return 'Stopped'
  }
}
