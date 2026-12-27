import { useEffect, useRef, useState } from 'react'
import MapQuestion from './MapQuestion'
import type { Question } from './practice'
import { Ask, Choices } from './Question'
import type { MultipleChoice } from './questions'
import Result from './Result'
import TypedAnswer from './TypedAnswer'
import { judge, type Verdict } from './typed'
import type { Place } from './usePlaces'

/** Asks the questions one at a time, then shows the result. */
export default function Round({
  questions,
  places,
  pool,
  typed,
  onPlayAgain,
  onPractise,
  onLeave,
}: {
  questions: MultipleChoice[]
  places: Place[]
  // The places in the categories that are switched on.
  pool: Place[]
  // Whether the player types the answers instead of choosing from the options.
  typed: boolean
  onPlayAgain: () => void
  onPractise: (mistakes: Question[]) => void
  onLeave: () => void
}) {
  // One entry per question answered so far; the score is worked out from it.
  const [answers, setAnswers] = useState<Verdict[]>([])
  const [index, setIndex] = useState(0)

  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const verdict = answers[index]
  const answered = verdict !== undefined
  const typing = typed && questions[index]?.kind !== 'map'

  // Keyboard and screen reader users start each question from its heading. When
  // typing, TypedAnswer takes the focus instead, so you can start writing at once.
  useEffect(() => {
    if (!typing) heading.current?.focus()
  }, [index, typing])
  useEffect(() => {
    if (answered) next.current?.focus({ preventScroll: true })
  }, [answered])

  if (index === questions.length) {
    return (
      <Result
        questions={questions}
        answers={answers}
        onPlayAgain={onPlayAgain}
        onPractise={onPractise}
        onLeave={onLeave}
      />
    )
  }

  const question = questions[index]
  const { kind, place, options, answer } = question
  const score = answers.filter(({ right }) => right).length

  return (
    // Side by side on a wide screen, except for the map, which needs all the width.
    <div className={kind === 'map' ? 'round' : 'round playing'}>
      <div className="round-top">
        <h2 ref={heading} tabIndex={-1} aria-describedby="prompt">
          Question {index + 1} of {questions.length}
        </h2>
        <p>Score {score}</p>
        <button type="button" onClick={onLeave}>
          Stop
        </button>
      </div>

      <Ask kind={kind} place={place.name} flag={place.flag} />

      <div className="reply">
        {kind === 'map' && (
          <MapQuestion
            place={place}
            pool={pool}
            number={index}
            picked={verdict && (pool.find(({ name }) => name === verdict.text)?.code ?? '')}
            answered={answered}
            onPick={(code) => {
              const text = pool.find((other) => other.code === code)?.name ?? ''
              setAnswers([...answers, { text, right: code === place.code }])
            }}
          />
        )}
        {typing && (
          <TypedAnswer
            key={index}
            verdict={verdict}
            onAnswer={(text) => setAnswers([...answers, judge(question, text, places)])}
          />
        )}
        {kind !== 'map' && !typed && (
          <Choices
            options={options}
            chosen={verdict?.text}
            answer={answered ? answer : undefined}
            onChoose={(text) => setAnswers([...answers, { text, right: text === answer }])}
          />
        )}

        <div className="feedback">
          {/* Always on the page, so screen readers notice when text arrives. */}
          <div role="status">
            {answered && feedback(question, verdict)}
          </div>
          {answered && (
            <p>
              <button
                ref={next}
                type="button"
                className="primary"
                onClick={() => setIndex(index + 1)}
              >
                {index + 1 === questions.length ? 'See result' : 'Next'}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function feedback({ kind, place, answer }: MultipleChoice, verdict: Verdict): string {
  const { right, accepted, twin } = verdict
  if (kind === 'map') {
    if (right) return '✓ Right!'
    const picked = verdict.text ? ` You picked ${verdict.text}.` : ''
    return `✗ Wrong.${picked} ${place.name} is marked on the map.`
  }

  let text = right ? '✓ Right!' : `✗ Wrong. The answer is ${answer}.`
  if (twin) text += ` This one is ${accepted}, but the flag of ${twin} looks the same.`
  // Shows the proper spelling, or the full name after a shortcut.
  else if (accepted && accepted !== verdict.text) text += ` ${accepted}.`

  const named = accepted ?? answer
  const others = kind === 'capital' ? place.capitals.filter((c) => c !== named) : []
  if (others.length > 0) text += ` Also a capital: ${others.join(', ')}.`
  return text
}
