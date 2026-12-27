import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { LoggedOut, send, type Account } from './account'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import { currentLanguage, LANGUAGES, texts } from './languages'
import { Failed, Loading } from './Notice'
import PlacesLoader from './PlacesLoader'
import QuizAnswers from './QuizAnswers'
import QuizRound from './QuizRound'
import type { Finished, QuizDetail, QuizRanking } from './quizzes'
import QuizTools from './QuizTools'
import RankingTable from './RankingTable'
import type { Place } from './usePlaces'

/** The page of one quiz. Which one comes from the address. */
export default function QuizPage({
  account,
  setAccount,
}: {
  account: Account | null | undefined
  setAccount: (account: Account | null) => void
}) {
  // Different on every visit, also when clicking the link of the page you are on.
  const visit = useLocation().key
  const { slug = '' } = useParams()
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  return (
    <Loader
      key={`${account?.username} ${visit}`}
      path={`/quizzes/${encodeURIComponent(slug)}`}
      loggedIn={!!account}
      onLoggedOut={() => setAccount(null)}
    />
  )
}

type Props = { path: string; loggedIn: boolean; onLoggedOut: () => void }

function Loader(props: Props) {
  const { data, error, reload } = useGet<QuizDetail>(props.path)
  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />
  return (
    <PlacesLoader>
      {(places) => <QuizGame quiz={data} places={places} {...props} />}
    </PlacesLoader>
  )
}

type Stage =
  | { name: 'intro' }
  // `game` is what the server calls this run. Without one, it isn't for the leaderboard.
  | { name: 'playing'; timed: boolean; game?: string }
  | { name: 'over'; timed: boolean; game?: string; found: string[]; seconds: number }

/** Before, during and after playing. */
function QuizGame({
  quiz,
  places,
  path,
  loggedIn,
  onLoggedOut,
}: Props & { quiz: QuizDetail; places: Place[] }) {
  const t = texts().quizzes
  const [stage, setStage] = useState<Stage>({ name: 'intro' })
  const [run, setRun] = useState(0) // how many times it was started
  const [saved, setSaved] = useState<Finished>()
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(false)

  // The answers, in the order of the server.
  const asked = useMemo(() => {
    const byCode = new Map(places.map((place) => [place.code, place]))
    return quiz.codes.flatMap((code) => byCode.get(code) ?? [])
  }, [quiz, places])

  async function start(timed: boolean) {
    if (waiting) return
    let game
    const address = `${path}/start?timed=${timed}`
    if (!timed || !loggedIn) {
      // Only to count it as played, so the game doesn't wait for it or mind an error.
      send('POST', address).catch(() => {})
    } else {
      setWaiting(true)
      setError('')
      try {
        game = (await send<{ game: string }>('POST', address)).game
      } catch (problem) {
        if (problem instanceof LoggedOut) return onLoggedOut()
        setError((problem as Error).message)
        return
      } finally {
        setWaiting(false)
      }
    }
    setError('')
    setSaved(undefined)
    setRun((n) => n + 1)
    setStage({ name: 'playing', timed, game })
  }

  async function save(game: string, found: string[]) {
    setWaiting(true)
    setError('')
    try {
      setSaved(await send<Finished>('POST', `${path}/finish`, { game, found }))
    } catch (problem) {
      setError((problem as Error).message)
    }
    setWaiting(false)
  }

  if (stage.name === 'playing') {
    return (
      <QuizRound
        key={run}
        quiz={quiz}
        asked={asked}
        places={places}
        timed={stage.timed}
        onEnd={(found, seconds, timed) => {
          // Without the clock at the end, it isn't for the leaderboard.
          const game = timed ? stage.game : undefined
          setStage({ name: 'over', timed, game, found, seconds })
          if (game && found.length > 0) save(game, found)
        }}
      />
    )
  }

  const over = stage.name === 'over' ? stage : undefined
  const buttons = (
    <>
      {error && !over && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="primary big"
          aria-disabled={waiting || undefined}
          onClick={() => start(true)}
        >
          {over ? texts().quizzes.again : t.start}
        </button>
        <button type="button" onClick={() => start(false)}>
          {t.untimed}
        </button>
      </div>
      <p className="count">{loggedIn ? t.untimedNote : t.joinNote}</p>
    </>
  )

  return (
    <>
      <p className="back">
        <Link to="/quizzes">
          <Icon name="back" />
          {t.all}
        </Link>
      </p>
      <h1>{quiz.title}</h1>
      {quiz.language && quiz.language !== currentLanguage() && (
        <p className="logged-out">{t.otherLanguage(LANGUAGES[quiz.language].name)}</p>
      )}
      <div className="side-by-side">
        {over ? (
          <section className="panel tinted yellow score">
            {/* autoFocus isn't for headings, so the ref does it once it appears. */}
            <h2 tabIndex={-1} ref={focusOnce}>
              {texts().days.score(over.found.length, asked.length)}
            </h2>
            <p>
              {t.took(formatTime(over.seconds))}{' '}
              <span role="status">{outcome(saved)}</span>
            </p>
            {error && over.game && (
              <p role="alert" className="form-error">
                {error}{' '}
                <button type="button" onClick={() => save(over.game!, over.found)}>
                  {texts().tryAgain}
                </button>
              </p>
            )}
            {buttons}
          </section>
        ) : (
          <section className="panel tinted yellow">
            <ul className="facts quiz-facts">
              <li>
                <Icon name="list" />
                {t.what[quiz.answer][quiz.clue]}
              </li>
              <li>
                <Icon name="clock" />
                {t.size(asked.length, formatTime(quiz.seconds))}
              </li>
              {quiz.author && (
                <li>
                  <Icon name="person" />
                  {t.by(quiz.author)}
                  {quiz.mine && `, ${quiz.is_public ? t.public : t.private}`.toLowerCase()}
                </li>
              )}
            </ul>
            {buttons}
          </section>
        )}
        {/* Another key loads it again with the result that was just saved. */}
        <Highscores key={saved?.record ? run : 0} path={path} length={asked.length} />
      </div>
      <QuizTools quiz={quiz} />
      {over && (
        <section className="section">
          <h2>{t.answers}</h2>
          <QuizAnswers quiz={quiz} asked={asked} found={over.found} over />
        </section>
      )}
    </>
  )
}

const focusOnce = (heading: HTMLHeadingElement | null) => heading?.focus()

function outcome(saved: Finished | undefined): string {
  const t = texts().quizzes
  if (!saved) return ''
  if (!saved.counted) return t.notCounted
  if (saved.record) return t.record
  return saved.best ? t.best(saved.best.found, formatTime(saved.best.seconds)) : ''
}

/** The best result of each player, of all time. */
function Highscores({ path, length }: { path: string; length: number }) {
  const t = texts().quizzes
  const { data, error } = useGet<QuizRanking>(`${path}/leaderboard`)
  return (
    <section className="panel">
      <h2>{t.highscores}</h2>
      <p role="status" className="count">
        {error ??
          (data ? (data.players ? t.ranking(data.players, length) : t.nobody) : texts().loading)}
      </p>
      {data && <RankingTable rows={data.rows} />}
    </section>
  )
}
