import { useState } from 'react'
import { areJoined, onShortestWays, shortestWay } from './borders'
import GameMap from './GameMap'
import { codesOf, pickEnds, triesFor } from './gameRules'
import type { GameProps } from './games'
import { texts } from './languages'
import NameBox from './NameBox'
import NamedSoFar from './NamedSoFar'
import { named } from './quizzes'
import { answerKey } from './typed'
import type { Place } from './usePlaces'

/** Join two countries by naming the ones between them, in any order. */
export default function RouteGame({ countries, places, option, onEnd, outcome }: GameProps) {
  const t = texts().games
  const [ends] = useState(() => pickEnds(countries, Math.random))
  const [from, to] = ends
  const [{ way, good }] = useState(() => {
    const codes = codesOf(countries)
    return {
      way: shortestWay(from.code, to.code, codes).map(
        (code) => countries.find((place) => place.code === code)!,
      ),
      good: onShortestWays(from.code, to.code, codes),
    }
  })
  const between = way.length - 2
  const [tried, setTried] = useState<Place[]>([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const left = triesFor(between) - tried.length
  const shortest = t.shortest(way.map(({ name }) => name).join(' → '))
  const isGood = ({ code }: Place) => good.includes(code)

  function enter() {
    if (!answerKey(text)) return
    const [place] = named(text, places, 'name')
    if (!place) return setMessage(t.unknown)
    if (tried.includes(place) || ends.includes(place)) {
      return setMessage(texts().quizzes.already)
    }
    if (place.category !== 'sovereign') return setMessage(t.onlyCountries)

    const now = [...tried, place]
    setTried(now)
    setText('')
    if (areJoined(from.code, to.code, now.map(({ code }) => code))) {
      onEnd(true, now.length === between ? t.perfect : t.joined(now.length, between, shortest))
    } else if (left === 1) onEnd(false, shortest)
    else setMessage(isGood(place) ? `✓ ${t.onTheWay(place.name)}` : t.detour(place.name))
  }

  return (
    <>
      <div className="game-top">
        <h2 className="game-ask">
          <img src={`/flags/${from.flag}.svg`} alt="" />
          {from.name} → {to.name}
          <img src={`/flags/${to.flag}.svg`} alt="" />
        </h2>
        <p>
          {t.route.ask(between)} <strong>{t.left(left)}</strong>
        </p>
        {outcome || (
          <NameBox
            label={`${from.name} → ${to.name}. ${t.route.ask(between)}`}
            text={text}
            message={message}
            onType={(typed) => {
              setText(typed)
              setMessage('')
            }}
            onEnter={enter}
            onGiveUp={() => onEnd(false, shortest)}
          />
        )}
      </div>
      {/* Without the map, you only see it at the end. */}
      {option === 'map' || outcome ? (
        <GameMap
          countries={countries}
          startAt={ends}
          chosen={ends}
          right={outcome ? [...way, ...tried.filter(isGood)] : tried.filter(isGood)}
          wrong={tried.filter((place) => !isGood(place))}
        />
      ) : (
        <NamedSoFar right={tried.filter(isGood)} wrong={tried.filter((place) => !isGood(place))} />
      )}
    </>
  )
}
