import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { texts } from './languages'
import MapQuestion from './MapQuestion'
import type { Question } from './practice'
import { Ask, Choices } from './Question'
import type { MultipleChoice } from './questions'
import Result from './Result'
import { Feedback, RoundTop } from './RoundParts'
import TypedAnswer from './TypedAnswer'
import { judge, type Verdict } from './typed'
import type { Place } from './usePlaces'

/** Asks the questions one at a time, then shows the result. */
export default function Round({
  questions,
  places,
  onMap,
  typed,
  onPlayAgain,
  onPractise,
  onLeave,
}: {
  questions: MultipleChoice[]
  places: Place[]
  // The places that can be clicked on the map.
  onMap: Place[]
  // Whether the player types the answers instead of choosing from the options.
  typed: boolean
  onPlayAgain: () => void
  onPractise: (mistakes: Question[]) => void
  onLeave: () => void
}) {
  const t = texts().round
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
      <RoundTop
        heading={heading}
        number={index + 1}
        length={questions.length}
        score={score}
        answered={answered}
        stop={
          <button type="button" className="stop" onClick={onLeave}>
            <Icon name="close" />
            {t.stop}
          </button>
        }
      />

      <Ask kind={kind} place={place.name} flag={place.flag} shape={place.shape} />

      <div className="reply">
        {kind === 'map' && (
          <MapQuestion
            place={place}
            pool={onMap}
            number={index}
            picked={verdict && (onMap.find(({ name }) => name === verdict.text)?.code ?? '')}
            answered={answered}
            onPick={(code) => {
              const text = onMap.find((other) => other.code === code)?.name ?? ''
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

        <Feedback
          right={verdict?.right}
          text={answered ? feedback(question, verdict) : ''}
          button={index + 1 === questions.length ? t.seeResult : t.next}
          next={next}
          onNext={() => setIndex(index + 1)}
        />
      </div>
    </div>
  )
}

function feedback({ kind, place, answer }: MultipleChoice, verdict: Verdict): string {
  const t = texts().round
  const { right, accepted, twin } = verdict
  if (kind === 'map') {
    return right ? t.right : t.wrongOnMap(place.name, verdict.text)
  }

  let text = right ? t.right : t.wrong(answer)
  if (twin) text += ` ${t.sameFlag(place.name, twin)}`
  // Shows the proper spelling, or the full name after a shortcut.
  else if (accepted && accepted !== verdict.text) text += ` ${accepted}.`

  const named = accepted ?? answer
  const others = kind === 'capital' ? place.capitals.filter((c) => c !== named) : []
  if (others.length > 0) text += ` ${t.alsoCapital(others.join(', '))}`
  return text
}
