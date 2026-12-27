import Icon from './Icon'
import { askKind, kindOf } from './kinds'
import { texts } from './languages'
import Outline from './Outline'

/** The question itself. Practice and the daily both use it. */
export function Ask({
  kind,
  place,
  flag,
  shape,
}: {
  kind: string
  // The name of the place, for the kinds of question that mention it.
  place: string | null
  flag: string | null
  shape?: string | null
}) {
  return (
    <div className={`ask ask-${kind}`}>
      <Icon name={kindOf(kind).icon} />
      <p id="prompt">{askKind(kind, place ?? '')}</p>
      {kind === 'flag' && (
        // The key stops the previous flag showing while the new one loads.
        <img
          key={flag}
          className="quiz-flag"
          src={`/flags/${flag}.svg`}
          alt={texts().round.flagToIdentify}
        />
      )}
      {kind === 'shape' && shape && (
        <Outline shape={shape} text={texts().round.shapeToIdentify} />
      )}
    </div>
  )
}

/** The options to choose from. Only the first click counts. */
export function Choices({
  options,
  chosen,
  answer,
  onChoose,
}: {
  options: string[]
  chosen: string | undefined
  // The right one, once it may be shown.
  answer: string | undefined
  onChoose: (option: string) => void
}) {
  const t = texts().round
  const done = chosen !== undefined
  return (
    <ul className="answers">
      {options.map((option) => {
        const right = option === answer
        const wrong = answer !== undefined && option === chosen && !right
        return (
          <li key={option}>
            {/* aria-disabled, not disabled: a disabled button loses the focus. */}
            <button
              type="button"
              className={right ? 'right' : wrong ? 'wrong' : undefined}
              aria-disabled={done || undefined}
              onClick={() => {
                if (!done) onChoose(option)
              }}
            >
              {option}
              <span className="mark">
                <span aria-hidden="true">{right ? '✓' : wrong ? '✗' : ''}</span>
                <span className="hidden-text">
                  {right ? t.rightAnswer : wrong ? t.wrongAnswer : ''}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
