import { useEffect, useRef } from 'react'
import type { Question } from './practice'
import type { MultipleChoice } from './questions'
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
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  const mistakes = questions
    .map((question, i) => ({ ...question, verdict: answers[i] }))
    .filter(({ verdict }) => !verdict.right)

  return (
    <div className="round">
      <h2 ref={heading} tabIndex={-1}>
        You got {questions.length - mistakes.length} of {questions.length}
      </h2>

      {mistakes.length > 0 && (
        <>
          <h3>To learn</h3>
          <ul className="mistakes">
            {mistakes.map(({ kind, place, answer, verdict }) => (
              <li key={`${kind} ${place.code}`}>
                <img src={`/flags/${place.flag}.svg`} alt="" />
                <div>
                  {kind === 'flag' && 'This flag: '}
                  {kind === 'capital' && `Capital of ${place.name}: `}
                  {kind === 'map' && 'On the map: '}
                  <strong>{answer}</strong>
                  <div className="count">
                    {verdict.text ? `You answered ${verdict.text}` : 'You didn’t know'}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="actions">
        <button type="button" className="primary" onClick={onPlayAgain}>
          Play again
        </button>
        {mistakes.length > 0 && (
          <button type="button" className="primary" onClick={() => onPractise(mistakes)}>
            Practise the mistakes
          </button>
        )}
        <button type="button" className="primary" onClick={onLeave}>
          Change what to practise
        </button>
      </div>
    </div>
  )
}
