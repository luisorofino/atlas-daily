import { useEffect, useMemo, useRef, useState } from 'react'
import { formatTime } from './daily'
import Icon from './Icon'
import { texts } from './languages'
import Outline from './Outline'
import QuizAnswers from './QuizAnswers'
import { shuffle } from './questions'
import {
  isOneByOne,
  isRightFor,
  mayGoOn,
  named,
  properAnswer,
  type QuizDetail,
} from './quizzes'
import { answerKey } from './typed'
import type { Place } from './usePlaces'
import WorldLoader from './WorldLoader'
import WorldMap from './WorldMap'
import { drawMap, type World } from './worldMap'

// How long to wait for the rest, when an answer is also the start of another one.
const PAUSE = 900

/** Playing: a box to type in, the clock, and what the quiz shows. */
export default function QuizRound({
  quiz,
  asked,
  places,
  timed,
  onEnd,
}: {
  quiz: QuizDetail
  asked: Place[]
  // Every place there is.
  places: Place[]
  timed: boolean
  onEnd: (found: string[], seconds: number) => void
}) {
  const t = texts().quizzes
  const oneByOne = isOneByOne(quiz.clue)
  const [found, setFound] = useState<string[]>([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  // One at a time: those still to answer, the first one being the one on the screen.
  const [queue, setQueue] = useState(() => (oneByOne ? shuffle(asked, Math.random) : []))
  const [startedAt] = useState(() => Date.now())
  const ended = useRef(false)
  const pause = useRef<number>(undefined)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => window.clearTimeout(pause.current), [])

  function end(now: string[]) {
    if (ended.current) return
    ended.current = true
    const seconds = Math.floor((Date.now() - startedAt) / 1000)
    onEnd(now, timed ? Math.min(seconds, quiz.seconds) : seconds)
  }

  function take(hits: Place[]) {
    const now = [...found, ...hits.map(({ code }) => code)]
    setFound(now)
    setText('')
    setMessage(`✓ ${hits.map((place) => properAnswer(place, quiz.answer)).join(', ')}`)
    setQueue(queue.filter((place) => !hits.includes(place)))
    if (now.length === asked.length) end(now)
  }

  /** Looks at what is typed. `final` is after Enter or a pause: it won't get longer. */
  function check(typed: string, final: boolean) {
    window.clearTimeout(pause.current)
    if (oneByOne) {
      if (isRightFor(queue[0], typed, quiz, places)) take([queue[0]])
      else if (final && answerKey(typed)) setMessage(t.notThisOne)
      return
    }
    const missing = asked.filter(({ code }) => !found.includes(code))
    const hits = named(typed, missing, quiz.answer)
    if (hits.length > 0) {
      const others = missing.filter((place) => !hits.includes(place))
      if (final || !mayGoOn(typed, others, quiz.answer)) return take(hits)
      pause.current = window.setTimeout(() => take(hits), PAUSE)
    } else if (final && answerKey(typed)) {
      setMessage(named(typed, asked, quiz.answer).length > 0 ? t.already : t.notAnAnswer)
    }
  }

  function skip() {
    setQueue([...queue.slice(1), queue[0]])
    setText('')
    setMessage('')
    input.current!.focus()
  }

  return (
    <div className="round quiz">
      <h1 className="hidden-text">{quiz.title}</h1>
      <div className="quiz-bar">
        <GiveUp onGiveUp={() => end(found)} />
        <p className="quiz-count">
          {found.length}/{asked.length}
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
        <p role="status" className="quiz-message">
          {message}
        </p>
      </div>

      {oneByOne && queue[0] && <Clue clue={quiz.clue} place={queue[0]} />}
      {quiz.clue === 'map' && (
        <WorldLoader>
          {(world) => <FilledMap world={world} asked={asked} found={found} />}
        </WorldLoader>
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
  const [now, setNow] = useState(startedAt)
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

/** Asks first: one wrong click would end a long quiz. */
function GiveUp({ onGiveUp }: { onGiveUp: () => void }) {
  const t = texts().quizzes
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="stop" onClick={() => dialog.current!.showModal()}>
        <Icon name="close" />
        {t.giveUp}
      </button>
      <dialog ref={dialog} aria-labelledby="give-up-title">
        <h2 id="give-up-title">{t.giveUpTitle}</h2>
        <p>{t.giveUpNote}</p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => dialog.current!.close()}>
            {texts().challenge.keepPlaying}
          </button>
          <button type="button" className="danger" onClick={onGiveUp}>
            {t.giveUp}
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
