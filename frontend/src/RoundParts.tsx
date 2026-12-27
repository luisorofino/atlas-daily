import type { ReactNode, RefObject } from 'react'
import { texts } from './languages'

// The parts of a round that practice and the daily share.

/** The bar on top: how to stop, how far you are, the score and, in the daily, a clock. */
export function RoundTop({
  heading,
  number,
  length,
  score,
  answered,
  stop,
  clock,
}: {
  heading: RefObject<HTMLHeadingElement | null>
  number: number
  length: number
  score: number
  answered: boolean
  stop: ReactNode
  clock?: ReactNode
}) {
  return (
    <div className="round-top">
      {stop}
      {/* Hidden from screen readers, because the heading says the same. */}
      <progress aria-hidden="true" max={length} value={answered ? number : number - 1} />
      {clock}
      <h2 ref={heading} tabIndex={-1} aria-describedby="prompt">
        {texts().round.question(number, length)}
      </h2>
      <p>{texts().round.score(score)}</p>
    </div>
  )
}

/** Says whether the answer was right, and leads to the next question. */
export function Feedback({
  right,
  text,
  button,
  next,
  onNext,
}: {
  // Nothing before the answer, or when something went wrong.
  right: boolean | undefined
  text: string
  button: string
  next: RefObject<HTMLButtonElement | null>
  onNext: () => void
}) {
  const verdict = right === undefined ? '' : right ? 'right' : 'wrong'
  return (
    <div className={`feedback ${text && 'shown'} ${verdict}`}>
      {/* Always on the page, so screen readers notice when text arrives. */}
      {/* A name such as "Washington, D.C." already has the full stop. */}
      <div role="status">{text.replaceAll('..', '.')}</div>
      {text && (
        <button ref={next} type="button" className="primary" onClick={onNext}>
          {button}
        </button>
      )}
    </div>
  )
}
