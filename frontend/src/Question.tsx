import Icon from './Icon'
import { kindOf } from './kinds'

/** The question itself. Practice and the daily both use it. */
export function Ask({
  kind,
  place,
  flag,
}: {
  kind: string
  // The name of the place, for the kinds of question that mention it.
  place: string | null
  flag: string | null
}) {
  return (
    <div className={`ask ask-${kind}`}>
      <Icon name={kindOf(kind).icon} />
      <p id="prompt">
        {kind === 'flag' && 'Whose flag is this?'}
        {kind === 'capital' && `What is the capital of ${place}?`}
        {kind === 'map' && `Where is ${place}? Click it on the map.`}
      </p>
      {kind === 'flag' && (
        // The key stops the previous flag showing while the new one loads.
        <img
          key={flag}
          className="quiz-flag"
          src={`/flags/${flag}.svg`}
          alt="Flag to identify"
        />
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
                  {right ? ', right answer' : wrong ? ', your wrong answer' : ''}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
