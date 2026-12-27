import Icon from './Icon'
import { currentLanguage, LANGUAGES, texts } from './languages'

/** Each language is written in itself, so that anyone can find theirs. */
export default function LanguagePicker({ onChange }: { onChange: (code: string) => void }) {
  return (
    <label className="language">
      <Icon name="globe" />
      <span className="hidden-text">{texts().language}</span>
      <select value={currentLanguage()} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(LANGUAGES).map(([code, { name }]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
