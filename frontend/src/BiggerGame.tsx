import { useEffect, useRef, useState } from 'react'
import { pickPair, type Measure } from './gameRules'
import type { GameProps } from './games'
import { language, texts } from './languages'
import { formatArea, formatPopulation } from './quizzes'

const MEASURES: Measure[] = ['population', 'area']

/** Two countries: which one has more people, or more land? */
export default function BiggerGame({ countries, option, streak, onEnd, outcome }: GameProps) {
  const t = texts().games
  const [measure] = useState(
    () =>
      MEASURES.find((one) => one === option) ??
      MEASURES[Math.floor(Math.random() * MEASURES.length)],
  )
  const [pair] = useState(() => pickPair(countries, measure, streak, Math.random))
  const [picked, setPicked] = useState('')
  const biggest = pair[0][measure]! > pair[1][measure]! ? pair[0] : pair[1]
  const { locale } = language()
  // Keyboard and screen reader users start each question from here.
  const question = useRef<HTMLHeadingElement>(null)
  useEffect(() => question.current!.focus(), [])
  const format = measure === 'population' ? formatPopulation : formatArea

  return (
    <>
      <h2 ref={question} tabIndex={-1} className="game-ask">
        {t.which[measure]}
      </h2>
      <div className="versus">
        {pair.map((place) => {
          const look = place === biggest ? 'right' : place.code === picked ? 'wrong' : ''
          return (
            <button
              key={place.code}
              type="button"
              className={picked && look}
              // Not `disabled`, which would make it hard to read.
              aria-disabled={picked !== ''}
              onClick={() => {
                if (picked) return
                setPicked(place.code)
                onEnd(place === biggest, '')
              }}
            >
              <img src={`/flags/${place.flag}.svg`} alt="" />
              <span>{place.name}</span>
              <strong>{picked ? format(place[measure]!, locale) : '?'}</strong>
            </button>
          )
        })}
      </div>
      {outcome}
    </>
  )
}
