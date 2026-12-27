import type { Ref } from 'react'
import { texts } from './languages'

/** The box of the games where you type names, and what happened with the last one. */
export default function NameBox({
  ref,
  label,
  text,
  message,
  onType,
  onEnter,
  onGiveUp,
}: {
  ref?: Ref<HTMLInputElement>
  label: string
  text: string
  message: string
  onType: (text: string) => void
  onEnter: () => void
  onGiveUp: () => void
}) {
  const t = texts().quizzes
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault() // stay on the page
          onEnter()
        }}
      >
        {/* No help from the browser: it would correct the spelling or suggest answers. */}
        <input
          ref={ref}
          type="text"
          aria-label={label}
          placeholder={t.typeName}
          value={text}
          onChange={(event) => onType(event.target.value)}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button type="button" onClick={onGiveUp}>
          {t.giveUp}
        </button>
      </form>
      <p role="status" className="count">
        {message}
      </p>
    </>
  )
}
