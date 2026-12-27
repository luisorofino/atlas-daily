import { useState } from 'react'
import { texts } from './languages'
import { answerKey, type Verdict } from './typed'

/** The text box for one question. After the answer it only shows what was typed. */
export default function TypedAnswer({
  verdict,
  onAnswer,
}: {
  verdict: Verdict | undefined
  onAnswer: (text: string) => void
}) {
  const [text, setText] = useState('')

  return (
    <form
      className="typed"
      onSubmit={(event) => {
        event.preventDefault() // stay on the page
        // An empty box is more likely a slip than an answer.
        if (!verdict && answerKey(text)) onAnswer(text.trim())
      }}
    >
      {/* No help from the browser: it would correct the spelling or remember answers. */}
      <input
        type="text"
        aria-labelledby="prompt"
        className={verdict && (verdict.right ? 'right' : 'wrong')}
        value={text}
        readOnly={verdict !== undefined}
        onChange={(event) => setText(event.target.value)}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {!verdict && (
        <div className="actions">
          <button type="submit" className="primary">
            {texts().round.answer}
          </button>
          <button type="button" onClick={() => onAnswer('')}>
            {texts().round.dontKnow}
          </button>
        </div>
      )}
    </form>
  )
}
