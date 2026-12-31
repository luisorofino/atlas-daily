import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { formatTime } from './daily'
import Icon, { type IconName } from './Icon'
import { texts } from './languages'
import Outline from './Outline'
import QuizAnswers from './QuizAnswers'
import { shuffle } from './questions'
import {
  isOneByOne,
  isRestOf,
  isRightFor,
  named,
  namedNow,
  NOTHING_TAKEN,
  properAnswer,
  type QuizDetail,
} from './quizzes'
import { answerKey } from './typed'
import type { SavedGame } from './savedGame'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

/** Playing: a box to type in, the clock, and what the quiz shows. */
export default function QuizRound({
  quiz,
  asked,
  places,
  game,
  onProgress,
  onEnd,
}: {
  quiz: QuizDetail
  asked: Place[]
  // Every place there is.
  places: Place[]
  // Just started, or to go on with after closing the page.
  game: SavedGame
  // To keep it, unless it is only to try a quiz that isn't saved.
  onProgress?: (now: Pick<SavedGame, 'found' | 'timed'>) => void
  // `timed` is whether it still had the clock at the end.
  onEnd: (found: string[], seconds: number, timed: boolean) => void
}) {
  const t = texts().quizzes
  const oneByOne = isOneByOne(quiz.clue)
  // Only the number of answers can be seen, not which ones.
  const blind = quiz.clue === 'none'
  const [timed, setTimed] = useState(game.timed)
  const [found, setFound] = useState(game.found)
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  // One at a time: those still to answer, the first one being the one on the screen.
  const [queue, setQueue] = useState(() => {
    const left = asked.filter(({ code }) => !game.found.includes(code))
    return oneByOne ? shuffle(left, Math.random) : []
  })
  const { startedAt } = game
  const ended = useRef(false)
  const last = useRef(NOTHING_TAKEN)
  const input = useRef<HTMLInputElement>(null)

  function end(now: string[]) {
    if (ended.current) return
    ended.current = true
    const seconds = Math.floor((Date.now() - startedAt) / 1000)
    onEnd(now, timed ? Math.min(seconds, quiz.seconds) : seconds, timed)
  }

  function take(hits: Place[], typed: string) {
    last.current = { text: typed, places: hits }
    const now = [...found, ...hits.map(({ code }) => code)]
    setFound(now)
    setText('')
    const names = hits.map((place) => properAnswer(place, quiz.answer)).join(', ')
    setMessage(`✓ ${blind ? t.right : names}`)
    setQueue(queue.filter((place) => !hits.includes(place)))
    onProgress?.({ found: now, timed })
    if (now.length === asked.length) end(now)
  }

  /** Looks at what is typed. `entered` is after Enter, to also say why it is wrong. */
  function check(typed: string, entered: boolean) {
    const missing = asked.filter(({ code }) => !found.includes(code))
    const hits = oneByOne
      ? queue.slice(0, 1).filter((place) => isRightFor(place, typed, quiz, places))
      : namedNow(typed, last.current, missing, quiz.answer)
    if (hits.length > 0) return take(hits, typed)
    if (isRestOf(last.current, typed, quiz.answer)) return setText('')
    if (!entered || !answerKey(typed)) return
    if (oneByOne) return setMessage(t.notThisOne)
    setMessage(named(typed, asked, quiz.answer).length > 0 ? t.already : t.notAnAnswer)
  }

  function skip() {
    setQueue([...queue.slice(1), queue[0]])
    setText('')
    setMessage('')
    input.current!.focus()
  }

  return (
    <div className="round quiz">
      <div className="quiz-bar">
        {/* A quiz can be tried before it has a title. */}
        {quiz.title && <h1>{quiz.title}</h1>}
        <AskFirst
          button={t.giveUp}
          icon="close"
          title={t.giveUpTitle}
          note={t.giveUpNote}
          onYes={() => end(found)}
        />
        <p className="quiz-count">
          {!blind && `${found.length}/${asked.length}`}
        </p>
        <Clock
          startedAt={startedAt}
          limit={timed ? quiz.seconds : undefined}
          onOver={() => end(found)}
        />
        <form
          onSubmit={(event) => {
            event.preventDefault() // stay on the page
            check(text, true)
          }}
        >
          {/* No help from the browser: it would correct the spelling or suggest answers. */}
          <input
            ref={input}
            type="text"
            aria-label={t.what[quiz.answer][quiz.clue]}
            placeholder={quiz.answer === 'name' ? t.typeName : t.typeCapital}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setMessage('')
              check(event.target.value, false)
            }}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {oneByOne && queue.length > 1 && (
            <button type="button" onClick={skip}>
              {t.skip}
            </button>
          )}
        </form>
        <div className="quiz-below">
          <p role="status">{message}</p>
          {timed && (
            <AskFirst
              button={t.dropClock}
              title={t.dropClockTitle}
              note={t.dropClockNote}
              onYes={() => {
                setTimed(false)
                onProgress?.({ found, timed: false })
                input.current!.focus()
              }}
            />
          )}
        </div>
      </div>

      {oneByOne && queue[0] && <Clue clue={quiz.clue} place={queue[0]} />}
      {quiz.clue === 'map' && (
        <WorldLoader>
          {(world) => <FilledMap world={world} asked={asked} found={found} />}
        </WorldLoader>
      )}
      {blind && (
        <p className="quiz-blind panel tinted yellow">
          {found.length}/{asked.length}
        </p>
      )}
      {quiz.clue === 'list' && <QuizAnswers quiz={quiz} asked={asked} found={found} />}
    </div>
  )
}

/** Counts down to the end, or up when there is no limit. */
function Clock({
  startedAt,
  limit,
  onOver,
}: {
  startedAt: number
  limit: number | undefined
  onOver: () => void
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])

  const passed = Math.max(0, (now - startedAt) / 1000)
  const over = limit !== undefined && passed >= limit
  useEffect(() => {
    if (over) onOver()
    // Once, when the time is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  const left = limit === undefined ? undefined : Math.max(0, Math.ceil(limit - passed))
  return (
    // role="timer" isn't read out loud every second.
    <div role="timer" className={left !== undefined && left <= 30 ? 'clock ending' : 'clock'}>
      <Icon name="clock" />
      {formatTime(left ?? Math.floor(passed))}
    </div>
  )
}

/** A button that asks first, for what can't be undone. The clock doesn't stop for it. */
function AskFirst({
  button,
  icon,
  title,
  note,
  onYes,
}: {
  button: string
  icon?: IconName
  title: string
  note: string
  onYes: () => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="stop" onClick={() => dialog.current!.showModal()}>
        {icon && <Icon name={icon} />}
        {button}
      </button>
      <dialog ref={dialog} aria-labelledby={id}>
        <h2 id={id}>{title}</h2>
        <p>{note}</p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => dialog.current!.close()}>
            {texts().challenge.keepPlaying}
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              // First, or the page behind it can't be focused.
              dialog.current!.close()
              onYes()
            }}
          >
            {button}
          </button>
        </div>
      </dialog>
    </>
  )
}

/** The one place to answer now. */
function Clue({ clue, place }: { clue: string; place: Place }) {
  const t = texts().round
  return (
    <div className={`ask ask-${clue}`}>
      {clue === 'flag' && (
        <img className="quiz-flag" src={`/flags/${place.flag}.svg`} alt={t.flagToIdentify} />
      )}
      {clue === 'shape' && place.shape && (
        <Outline shape={place.shape} text={t.shapeToIdentify} />
      )}
      {clue === 'capital' && <p id="prompt">{place.capitals.join(', ')}</p>}
    </div>
  )
}

/** The map, with the places found so far. The land that isn't an answer is grey. */
function FilledMap({ world, asked, found }: { world: World; asked: Place[]; found: string[] }) {
  const drawn = useMemo(
    () => drawMap(world, new Set(asked.map(({ code }) => code))),
    [world, asked],
  )
  const marks = useMemo(
    () => Object.fromEntries(found.map((code) => [code, 'right'])),
    [found],
  )
  return (
    <WorldMap
      drawn={drawn}
      marks={marks}
      onPick={() => {}}
      startAt={asked.map(({ code }) => code)}
    />
  )
}
