import { useState } from 'react'
import { currentLanguage, LANGUAGES, texts } from './languages'
import Option from './Option'

/**
 * Each language is written in itself, so that anyone can find theirs. It works for any
 * number of them: they come from the list in languages.ts.
 */
export default function LanguagePicker({
  onChoose,
}: {
  onChoose: (code: string) => Promise<void>
}) {
  const [error, setError] = useState('')
  return (
    <fieldset className="language">
      <legend>{texts().language}</legend>
      {Object.entries(LANGUAGES).map(([code, { name }]) => (
        <Option
          key={code}
          type="radio"
          group="language"
          look="chip"
          checked={code === currentLanguage()}
          onChange={() => {
            setError('')
            onChoose(code).catch((problem: Error) => setError(problem.message))
          }}
        >
          <span lang={code}>{name}</span>
        </Option>
      ))}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
