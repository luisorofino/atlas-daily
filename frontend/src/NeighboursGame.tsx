import { useEffect, useRef, useState } from 'react'
import { neighbours } from './borders'
import GameMap from './GameMap'
import { codesOf, pickCountry } from './gameRules'
import type { GameProps } from './games'
import { texts } from './languages'
import NameBox from './NameBox'
import NamedSoFar from './NamedSoFar'
import { mayGoOn, named } from './quizzes'
import { answerKey } from './typed'
import type { Place } from './usePlaces'

const MISTAKES = 3
// How long to wait for the rest, when a name is also the start of another one.
const PAUSE = 900

/** Name every country that borders this one. */
export default function NeighboursGame({ countries, places, option, onEnd, outcome }: GameProps) {
  const t = texts().games
  const [country] = useState(() => pickCountry(countries, Math.random))
  const [asked] = useState(() => {
    const codes = neighbours(country.code, codesOf(countries))
    return countries.filter(({ code }) => codes.includes(code))
  })
  const [found, setFound] = useState<Place[]>([])
  const [wrong, setWrong] = useState<Place[]>([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const pause = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(pause.current), [])

  const missing = asked.filter((place) => !found.includes(place))
  const list = (some: Place[]) => some.map(({ name }) => name).join(', ')

  function take(hit: Place) {
    setFound([...found, hit])
    setText('')
    setMessage(`✓ ${hit.name}`)
    if (missing.length === 1) onEnd(true, t.neighboursAre(list(asked)))
  }

  function type(typed: string) {
    window.clearTimeout(pause.current)
    setText(typed)
    setMessage('')
    const [hit] = named(typed, missing, 'name')
    if (!hit) return
    // Any other country, not only the neighbours, or the wait would be a clue.
    const others = countries.filter((place) => place !== hit)
    if (mayGoOn(typed, others, 'name')) {
      pause.current = window.setTimeout(() => take(hit), PAUSE)
    } else take(hit)
  }

  function enter() {
    window.clearTimeout(pause.current)
    if (!answerKey(text)) return
    const [hit] = named(text, missing, 'name')
    if (hit) return take(hit)
    const [place] = named(text, places, 'name')
    if (!place) return setMessage(t.unknown)
    if (found.includes(place) || wrong.includes(place)) {
      return setMessage(texts().quizzes.already)
    }
    if (place.category !== 'sovereign') return setMessage(t.onlyCountries)
    setText('')
    if (place === country) return setMessage(t.itself)
    setWrong([...wrong, place])
    if (wrong.length + 1 === MISTAKES) return lose()
    setMessage(`✗ ${t.notNeighbour(place.name, MISTAKES - wrong.length - 1)}`)
  }

  function lose() {
    window.clearTimeout(pause.current)
    onEnd(false, t.youMissed(list(missing)))
  }

  return (
    <>
      <div className="game-top">
        <h2 className="game-ask">
          <img src={`/flags/${country.flag}.svg`} alt="" />
          {country.name}
        </h2>
        <p>
          {t.neighbours.ask} <strong>{`${found.length}/${asked.length}`}</strong>
        </p>
        {outcome || (
          <NameBox
            label={`${country.name}. ${t.neighbours.ask}`}
            text={text}
            message={message}
            onType={type}
            onEnter={enter}
            onGiveUp={lose}
          />
        )}
      </div>
      {/* Without the map, you only see it at the end. */}
      {option === 'map' || outcome ? (
        <GameMap
          countries={countries}
          startAt={[country, ...asked]}
          chosen={[country]}
          right={outcome ? asked : found}
          wrong={wrong}
        />
      ) : (
        <NamedSoFar right={found} wrong={wrong} />
      )}
    </>
  )
}
