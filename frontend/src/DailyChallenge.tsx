import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { LoggedOut, send, type Account } from './account'
import Countdown from './Countdown'
import { useGet, type DailyState } from './daily'
import { DailyAnswers, DailyScore } from './DailyResult'
import DailyRound from './DailyRound'
import Icon from './Icon'
import { texts } from './languages'
import Leaderboard from './Leaderboard'
import { Failed, Loading } from './Notice'
import { challengeTint } from './tints'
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
      <Loading>{texts().loadingSlow}</Loading>
    )
  }
  return (
    <>
      {loggedOut && !account && (
        <p role="alert" className="logged-out">
          {texts().challenge.loggedOut}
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

  if (!daily) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />

  if (daily.status === 'playing') {
    return (
      <>
        <h1 className="hidden-text">{daily.name}</h1>
        <DailyRound
          daily={daily}
          path={path}
          onChange={setPlayed}
          onLoggedOut={onLoggedOut}
        />
      </>
    )
  }

  const ended = daily.status === 'finished' || daily.status === 'stopped'
  return (
    <>
      <p className="back">
        <Link to="/daily">
          <Icon name="back" />
          {texts().challenge.all}
        </Link>
      </p>
      <h1>{daily.name}</h1>
      {ended ? (
        <DailyScore daily={daily} onNew={startAgain} />
      ) : (
        <Intro
          daily={daily}
          path={path}
          loggedIn={loggedIn}
          onStart={setPlayed}
          onLoggedOut={onLoggedOut}
        />
      )}
      {/* The key loads them again when something has changed. */}
      <div className="side-by-side" key={`${daily.day} ${daily.status}`}>
        <Leaderboard path={path} today={daily.day} />
        {loggedIn && <YourDays path={path} today={daily.day} />}
      </div>
      {ended && <DailyAnswers review={daily.review} />}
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
  const t = texts().challenge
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
    <div className={`intro panel tinted ${challengeTint(daily.slug)}`}>
      <p className="lead">{daily.description}</p>
      <ul className="facts">
        <li>
          <Icon name="once" />
          {t.oneAttempt}
        </li>
        <li>
          <Icon name="clock" />
          {t.clockRuns}
        </li>
      </ul>
      {loggedIn ? (
        <>
          <button
            type="button"
            className="primary big"
            aria-disabled={starting || undefined}
            onClick={start}
          >
            {t.start}
          </button>
          <p role="alert" className="form-error">
            {error}
          </p>
        </>
      ) : (
        <p>{t.join}</p>
      )}
      <Countdown day={daily.day} />
    </div>
  )
}
