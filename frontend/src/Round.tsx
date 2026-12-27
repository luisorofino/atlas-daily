import { useEffect, useRef, useState } from 'react'
import type { Question } from './practice'
import type { MultipleChoice } from './questions'
import Result from './Result'

/** Asks the questions one at a time, then shows the result. */
export default function Round({
  questions,
  onPlayAgain,
  onPractise,
  onLeave,
}: {
  questions: MultipleChoice[]
  onPlayAgain: () => void
  onPractise: (mistakes: Question[]) => void
  onLeave: () => void
}) {
  // One entry per question answered so far; the score is worked out from it.
  const [answers, setAnswers] = useState<string[]>([])
  const [index, setIndex] = useState(0)

  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const picked = answers[index]
  const answered = picked !== undefined

  // Keyboard and screen reader users start each question from its heading.
  useEffect(() => heading.current?.focus(), [index])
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

  const { kind, place, options, answer } = questions[index]
  const score = answers.filter((text, i) => text === questions[i].answer).length
  const others = kind === 'capital' ? place.capitals.slice(1) : []

  return (
    <div className="round">
      <div className="round-top">
        <h2 ref={heading} tabIndex={-1} aria-describedby="prompt">
          Question {index + 1} of {questions.length}
        </h2>
        <p>Score {score}</p>
        <button type="button" onClick={onLeave}>
          Stop
        </button>
      </div>

      <p id="prompt">
        {kind === 'flag'
          ? 'Whose flag is this?'
          : `What is the capital of ${place.name}?`}
      </p>
      {kind === 'flag' && (
        // The key stops the previous flag showing while the new one loads.
        <img
          key={place.flag}
          className="quiz-flag"
          src={`/flags/${place.flag}.svg`}
          alt="Flag to identify"
        />
      )}

      <ul className="answers">
        {options.map((option) => {
          const right = answered && option === answer
          const wrong = option === picked && option !== answer
          return (
            <li key={option}>
              {/* aria-disabled, not disabled: a disabled button loses the focus. */}
              <button
                type="button"
                className={right ? 'right' : wrong ? 'wrong' : undefined}
                aria-disabled={answered || undefined}
                onClick={() => {
                  if (!answered) setAnswers([...answers, option])
                }}
              >
                {option}
                <span className="mark">
                  <span aria-hidden="true">{right ? '✓' : wrong ? '✗' : ''}</span>
                  <span className="hidden-text">
                    {right ? ', right answer' : wrong ? ', your wrong answer' : ''}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="feedback">
        {/* Always on the page, so screen readers notice when text arrives. */}
        <div role="status">
          {answered && (
            <>
              {picked === answer ? '✓ Right!' : `✗ Wrong. The answer is ${answer}.`}
              {others.length > 0 && ` Also a capital: ${others.join(', ')}.`}
            </>
          )}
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
  )
}
