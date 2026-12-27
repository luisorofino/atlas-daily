import { useEffect, useRef } from 'react'
import { texts } from './languages'
import Pips from './Pips'
import type { Question } from './practice'
import type { MultipleChoice } from './questions'
import { Review, Reviews } from './Reviews'
import type { Verdict } from './typed'

export default function Result({
  questions,
  answers,
  onPlayAgain,
  onPractise,
  onLeave,
}: {
  questions: MultipleChoice[]
  answers: Verdict[]
  onPlayAgain: () => void
  onPractise: (mistakes: Question[]) => void
  onLeave: () => void
}) {
  const t = texts().result
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  const mistakes = questions
    .map((question, i) => ({ ...question, verdict: answers[i] }))
    .filter(({ verdict }) => !verdict.right)

  return (
    <div className="round result">
      <div className="score panel tinted violet">
        <h2 ref={heading} tabIndex={-1}>
          {t.score(questions.length - mistakes.length, questions.length)}
        </h2>
        <Pips results={answers.map(({ right }) => right)} />
        <div className="actions">
          <button type="button" className="primary" onClick={onPlayAgain}>
            {t.playAgain}
          </button>
          {mistakes.length > 0 && (
            <button type="button" onClick={() => onPractise(mistakes)}>
              {t.practiseMistakes}
            </button>
          )}
          <button type="button" onClick={onLeave}>
            {t.change}
          </button>
        </div>
      </div>

      {mistakes.length > 0 && (
        <section className="section">
          <h3>{t.toLearn}</h3>
          <Reviews>
            {mistakes.map(({ kind, place, answer, verdict }) => (
              <Review
                key={`${kind} ${place.code}`}
                kind={kind}
                place={place.name}
                flag={place.flag}
                shape={place.shape}
                answer={answer}
                right={false}
              >
                {verdict.text ? t.youAnswered(verdict.text) : t.didntKnow}
              </Review>
            ))}
          </Reviews>
        </section>
      )}
    </div>
  )
}
