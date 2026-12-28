import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { LoggedOut, NoAnswer, send, type Account } from './account'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import Level from './Level'
import { currentLanguage, LANGUAGES, texts } from './languages'
import { Failed, Loading } from './Notice'
import PlacesLoader from './PlacesLoader'
import { QuizReview } from './QuizAnswers'
import QuizRound from './QuizRound'
import type { Finished, QuizDetail, QuizRanking } from './quizzes'
import QuizTools from './QuizTools'
import RankingTable from './RankingTable'
import { forgetGame, gameKey, newGame, savedGame, saveGame, type SavedGame } from './savedGame'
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
      player={account?.username}
      onLoggedOut={() => setAccount(null)}
    />
  )
}

// `player` is nobody without an account.
type Props = { path: string; player: string | undefined; onLoggedOut: () => void }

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
  | { name: 'playing'; game: SavedGame }
  | { name: 'over'; game: SavedGame; seconds: number }

// The free backend sleeps when nobody uses it, also during a long quiz, and takes about a
// minute to wake.
const RETRY_EVERY = 3_000
const GIVE_UP_AFTER = 120_000

/** Before, during and after playing. */
function QuizGame({
  quiz,
  places,
  path,
  player,
  onLoggedOut,
}: Props & { quiz: QuizDetail; places: Place[] }) {
  const t = texts().quizzes
  const key = gameKey(player, quiz.slug)
  // Goes on with the game that was left halfway, if there is one.
  const [stage, setStage] = useState<Stage>(() => {
    const game = savedGame(key, quiz.seconds)
    if (!game) return { name: 'intro' }
    const { seconds } = game
    return seconds === undefined ? { name: 'playing', game } : { name: 'over', game, seconds }
  })
  const [run, setRun] = useState(0) // how many times it was started
  const [saved, setSaved] = useState<Finished>()
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [saving, setSaving] = useState(false)
  const closed = useRef(false)
  const sending = useRef(false)

  useEffect(() => {
    closed.current = false
    // It ended while the page was closed, or the server didn't get it.
    if (stage.name === 'over') finish(stage.game, stage.seconds)
    return () => {
      closed.current = true
    }
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The answers, in the order of the server.
  const asked = useMemo(() => {
    const byCode = new Map(places.map((place) => [place.code, place]))
    return quiz.codes.flatMap((code) => byCode.get(code) ?? [])
  }, [quiz, places])

  async function start(timed: boolean) {
    // The result of the last game goes first: starting again would replace it.
    if (waiting || saving) return
    let run: string | undefined
    const address = `${path}/start?timed=${timed}`
    if (!timed || !player) {
      // Only to count it as played, so the game doesn't wait for it or mind an error.
      send('POST', address).catch(() => {})
    } else {
      setWaiting(true)
      setError('')
      try {
        run = (await send<{ game: string }>('POST', address)).game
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
    const game = newGame(timed, run)
    saveGame(key, game)
    setStage({ name: 'playing', game })
  }

  /** Ends the game, and sends it if it is for the leaderboard. */
  function finish(game: SavedGame, seconds: number) {
    setStage({ name: 'over', game, seconds })
    // Without the clock at the end, it isn't for the leaderboard.
    if (!game.timed || !game.game || game.found.length === 0) return forgetGame(key)
    // Kept until the server has it, so that closing the page now doesn't lose it.
    saveGame(key, { ...game, seconds })
    save(game, seconds)
  }

  async function save({ game, found }: SavedGame, seconds: number) {
    // The server only takes a game once.
    if (sending.current) return
    sending.current = true
    const startedAt = Date.now()
    setSaving(true)
    setError('')
    while (!closed.current) {
      try {
        setSaved(await send<Finished>('POST', `${path}/finish`, { game, found, seconds }))
        forgetGame(key)
        break
      } catch (problem) {
        if (problem instanceof NoAnswer && Date.now() - startedAt < GIVE_UP_AFTER) {
          await new Promise((resolve) => window.setTimeout(resolve, RETRY_EVERY))
          continue
        }
        // Logged out or without connection, it can still be sent later. If the server
        // refused it, it never will.
        const later = problem instanceof NoAnswer || problem instanceof LoggedOut
        if (!later) forgetGame(key)
        setError((problem as Error).message)
        break
      }
    }
    sending.current = false
    setSaving(false)
  }

  if (stage.name === 'playing') {
    return (
      <QuizRound
        key={run}
        quiz={quiz}
        asked={asked}
        places={places}
        game={stage.game}
        onProgress={(now) => saveGame(key, { ...stage.game, ...now })}
        onEnd={(found, seconds, timed) => finish({ ...stage.game, found, timed }, seconds)}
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
          aria-disabled={waiting || saving || undefined}
          onClick={() => start(true)}
        >
          {over ? texts().quizzes.again : t.start}
        </button>
        <button
          type="button"
          aria-disabled={waiting || saving || undefined}
          onClick={() => start(false)}
        >
          {t.untimed}
        </button>
      </div>
      <p className="count">{player ? t.untimedNote : t.joinNote}</p>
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
              {texts().days.score(over.game.found.length, asked.length)}
            </h2>
            <p>
              {t.took(formatTime(over.seconds))}{' '}
              <span role="status">{saving ? t.saving : outcome(saved)}</span>
            </p>
            {error && over.game.game && (
              <p role="alert" className="form-error">
                {error}{' '}
                <button type="button" onClick={() => save(over.game, over.seconds)}>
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
              <li>
                <Level difficulty={quiz.difficulty} />
              </li>
              {quiz.author && (
                <li>
                  <Icon name="person" />
                  <span>
                    {quiz.author_id ? (
                      <Link to={`/players/${quiz.author_id}`}>{t.by(quiz.author)}</Link>
                    ) : (
                      t.by(quiz.author)
                    )}
                    {quiz.mine && `, ${quiz.is_public ? t.public : t.private}`.toLowerCase()}
                  </span>
                </li>
              )}
            </ul>
            {buttons}
          </section>
        )}
        {/* Another key loads it again with the result that was just saved. */}
        <Highscores key={saved?.record ? `after ${run}` : 'before'} path={path} length={asked.length} />
      </div>
      <QuizTools quiz={quiz} />
      {over && <QuizReview quiz={quiz} asked={asked} found={over.game.found} />}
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
