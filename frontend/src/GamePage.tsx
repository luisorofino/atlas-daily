import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { bestStreak, saveStreak } from './bestStreaks'
import { GAMES, type GameInfo } from './games'
import Icon from './Icon'
import { texts } from './languages'
import { Failed, Loading } from './Notice'
import Option from './Option'
import { usePlaces, type Place } from './usePlaces'

/** One game: its rules, and then question after question until you miss one. */
export default function GamePage() {
  const { slug } = useParams()
  const { result, tryAgain } = usePlaces()
  const game = GAMES.find((one) => one.slug === slug)

  if (!game) {
    return (
      <div className="notice">
        <p>{texts().noPage}</p>
        <Link to="/games">{texts().games.all}</Link>
      </div>
    )
  }
  if (result.status === 'failed') return <Failed onRetry={tryAgain}>{texts().noPlaces}</Failed>
  if (result.status === 'loading') {
    return <Loading>{result.slow ? texts().wakingUp : texts().loading}</Loading>
  }
  return <Ready key={game.slug} game={game} places={result.places} />
}

function Ready({ game, places }: { game: GameInfo; places: Place[] }) {
  const t = texts().games
  const { slug, options, icon, tint } = game
  const [option, setOption] = useState(options[0])
  const [playing, setPlaying] = useState(false)
  const [returned, setReturned] = useState(false)
  if (playing) {
    return (
      <Playing
        game={game}
        places={places}
        option={option}
        onStop={() => {
          setPlaying(false)
          setReturned(true)
        }}
      />
    )
  }

  const best = bestStreak(slug, option)
  return (
    <>
      <p className="back">
        <Link to="/games">
          <Icon name="back" />
          {t.all}
        </Link>
      </p>
      <h1>{t[slug].title}</h1>
      <section className={`game-start panel tinted ${tint}`}>
        <Icon name={icon} />
        <ul>
          {t[slug].rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <fieldset>
          <legend>{t[slug].choose}</legend>
          {options.map((one) => (
            <Option
              key={one}
              type="radio"
              group="option"
              look="chip"
              checked={one === option}
              onChange={() => setOption(one)}
            >
              {t.options[one]}
            </Option>
          ))}
        </fieldset>
        <div className="actions">
          <button
            type="button"
            className="primary big"
            onClick={() => setPlaying(true)}
            // After a game, so that Enter starts another.
            autoFocus={returned}
          >
            {t.start}
          </button>
          {best > 0 && <strong>{t.best(best)}</strong>}
        </div>
      </section>
    </>
  )
}

function Playing({
  game: { slug, Game },
  places,
  option,
  onStop,
}: {
  game: GameInfo
  places: Place[]
  option: string
  onStop: () => void
}) {
  const t = texts().games
  const [countries] = useState(() => places.filter((one) => one.category === 'sovereign'))
  const [number, setNumber] = useState(1)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(() => bestStreak(slug, option))
  const [ended, setEnded] = useState<{ won: boolean; text: string }>()

  function end(won: boolean, text: string) {
    setEnded({ won, text })
    if (!won) return
    setStreak(streak + 1)
    setBest(Math.max(best, streak + 1))
    saveStreak(slug, option, streak + 1)
  }

  function goOn() {
    if (!ended!.won) setStreak(0)
    setEnded(undefined)
    setNumber(number + 1)
  }

  return (
    <div className="round quiz game">
      <h1 className="hidden-text">{t[slug].title}</h1>
      <div className="game-bar">
        <button type="button" className="stop" onClick={onStop}>
          <Icon name="close" />
          {texts().round.stop}
        </button>
        <p>{t.streak(streak)}</p>
        <p className="count">{t.best(best)}</p>
      </div>
      {/* With another key, it is a new question. */}
      <Game
        key={number}
        countries={countries}
        places={places}
        option={option}
        // A lost question keeps showing the streak that it ended.
        streak={streak}
        onEnd={end}
        outcome={ended && <Outcome {...ended} streak={streak} onNext={goOn} />}
      />
    </div>
  )
}

// So that Enter, pressed after an answer that was already taken, doesn't skip this.
const FOCUS_AFTER = 600

function Outcome({
  won,
  text,
  streak,
  onNext,
}: {
  won: boolean
  text: string
  streak: number
  onNext: () => void
}) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => button.current!.focus(), FOCUS_AFTER)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className={won ? 'outcome' : 'outcome lost'}>
      <p role="status">
        <strong>{won ? texts().round.right : texts().games.over(streak)}</strong> {text}
      </p>
      <button ref={button} type="button" className="primary" onClick={onNext}>
        {won ? texts().round.next : texts().result.playAgain}
      </button>
    </div>
  )
}
