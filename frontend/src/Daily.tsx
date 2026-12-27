import { Fragment, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { LoggedOut, send, type Account } from './account'
import { nextStart, useGet, useIsOver, type DailyState } from './daily'
import DailyResult from './DailyResult'
import DailyRound from './DailyRound'
import Leaderboard from './Leaderboard'
import YourDays from './YourDays'

// Which of the backend's challenges to play. See backend/app/challenges.py.
const CHALLENGE = '/daily/classic'

export default function Daily({
  account,
  setAccount,
}: {
  account: Account | null | undefined
  setAccount: (account: Account | null) => void
}) {
  // Different on every visit, also when clicking the link of the page you are on.
  const visit = useLocation().key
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
        path={CHALLENGE}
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
      {daily.status === 'finished' && <DailyResult daily={daily} onNew={startAgain} />}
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
  const over = useIsOver(daily.day)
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
