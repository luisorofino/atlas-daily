import { Fragment, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { LoggedOut, send, type Account } from './account'
import { nextStart, useGet, useSecondsLeft, type DailyState } from './daily'
import DailyResult from './DailyResult'
import DailyRound from './DailyRound'
import Leaderboard from './Leaderboard'
import { loadWorld } from './worldMap'
import YourDays from './YourDays'

/** The page of one challenge. Which one comes from the address. */
export default function DailyChallenge({
  account,
  setAccount,
}: {
  account: Account | null | undefined
  setAccount: (account: Account | null) => void
}) {
  // Different on every visit, also when clicking the link of the page you are on.
  const visit = useLocation().key
  const { slug = '' } = useParams()
  const [loggedOut, setLoggedOut] = useState(false)

  if (account === undefined) {
    return (
      <p role="status" className="notice">
        Loading… If the server was asleep, this can take about a minute.
      </p>
    )
  }
  return (
    <>
      {loggedOut && !account && (
        <p role="alert" className="logged-out">
          You were logged out. If you had started, log in to go on: the clock keeps
          running.
        </p>
      )}
      {/* With another key, the page starts again with what the backend says now. */}
      <Challenge
        key={`${account?.username} ${visit}`}
        path={`/daily/${encodeURIComponent(slug)}`}
        loggedIn={!!account}
        onLoggedOut={() => {
          setLoggedOut(true)
          setAccount(null)
        }}
      />
    </>
  )
}

function Challenge({
  path,
  loggedIn,
  onLoggedOut,
}: {
  path: string
  loggedIn: boolean
  onLoggedOut: () => void
}) {
  const { data, error, reload } = useGet<DailyState>(path)
  // Newer than what was loaded, once the player starts or answers.
  const [played, setPlayed] = useState<DailyState>()
  const daily = played ?? data

  // Before the clock starts, so that nobody loses time waiting for the map.
  const needsMap = daily?.kinds.includes('map')
  useEffect(() => {
    // If it fails, the question itself says so and lets the player try again.
    if (needsMap) loadWorld().catch(() => {})
  }, [needsMap])

  function startAgain() {
    setPlayed(undefined)
    reload()
  }

  if (error && !daily) {
    return (
      <div role="alert" className="notice">
        <p>{error}</p>
        <button type="button" className="primary" onClick={reload}>
          Try again
        </button>
      </div>
    )
  }
  if (!daily) {
    return (
      <p role="status" className="notice">
        Loading…
      </p>
    )
  }

  return (
    <>
      <h1>{daily.name}</h1>
      {daily.status !== 'playing' && (
        <p className="back">
          <Link to="/daily">All dailies</Link>
        </p>
      )}
      {daily.status === 'not started' && (
        <Intro
          daily={daily}
          path={path}
          loggedIn={loggedIn}
          onStart={setPlayed}
          onLoggedOut={onLoggedOut}
        />
      )}
      {daily.status === 'playing' && (
        <DailyRound
          daily={daily}
          path={path}
          onChange={setPlayed}
          onLoggedOut={onLoggedOut}
        />
      )}
      {(daily.status === 'finished' || daily.status === 'stopped') && (
        <DailyResult daily={daily} onNew={startAgain} />
      )}
      {daily.status !== 'playing' && (
        // The key loads them again when something has changed.
        <Fragment key={`${daily.day} ${daily.status}`}>
          <Leaderboard path={path} today={daily.day} />
          {loggedIn && <YourDays path={path} />}
        </Fragment>
      )}
    </>
  )
}

function Intro({
  daily,
  path,
  loggedIn,
  onStart,
  onLoggedOut,
}: {
  daily: DailyState
  path: string
  loggedIn: boolean
  onStart: (daily: DailyState) => void
  onLoggedOut: () => void
}) {
  const over = useSecondsLeft(daily.day) === 0
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  async function start() {
    if (starting) return
    setStarting(true)
    setError('')
    try {
      onStart(await send<DailyState>('POST', `${path}/start`))
    } catch (problem) {
      if (problem instanceof LoggedOut) return onLoggedOut()
      setError((problem as Error).message)
      setStarting(false)
    }
  }

  return (
    <div className="daily-intro">
      <p className="lead">{daily.description}</p>
      {loggedIn ? (
        <>
          <p>
            You have one attempt. The clock runs from Start to your last answer, even if
            you close the page.
          </p>
          <button
            type="button"
            className="primary"
            aria-disabled={starting || undefined}
            onClick={start}
          >
            Start
          </button>
          <p role="alert" className="form-error">
            {error}
          </p>
        </>
      ) : (
        <p>
          <Link to="/account">Log in</Link> or <Link to="/signup">sign up</Link> to play.
          You can <Link to="/practice">practise</Link> without an account.
        </p>
      )}
      {!over && (
        <p className="count">The next one starts at {nextStart(daily.day)}, your time.</p>
      )}
    </div>
  )
}
