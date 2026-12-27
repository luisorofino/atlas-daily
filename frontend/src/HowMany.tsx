import { useState } from 'react'
import { texts } from './languages'

/**
 * Choose a number from 1 to `most` with a slider or by typing it.
 *
 * The far end of the slider means "all", which stays "all" when `most` changes.
 */
export default function HowMany({
  value,
  most,
  onChange,
}: {
  value: number | 'all'
  most: number
  onChange: (value: number | 'all') => void
}) {
  const t = texts().setup
  const shown = value === 'all' ? most : Math.min(value, most)
  // What is in the box while someone types, which can be empty or too high for a moment.
  const [typed, setTyped] = useState<string>()

  function type(text: string) {
    setTyped(text)
    const number = Number(text)
    if (Number.isInteger(number) && number >= 1) onChange(Math.min(number, most))
  }

  return (
    <fieldset className="how-many" disabled={most === 0}>
      <legend>{t.howMany}</legend>
      <div>
        <input
          type="range"
          aria-label={t.howMany}
          min={Math.min(1, most)}
          max={most}
          value={shown}
          onChange={(event) => {
            const number = event.target.valueAsNumber
            onChange(number === most ? 'all' : number)
          }}
        />
        <input
          type="number"
          inputMode="numeric"
          aria-label={t.typeHowMany}
          min={Math.min(1, most)}
          max={most}
          value={typed ?? shown}
          onChange={(event) => type(event.target.value)}
          onBlur={() => setTyped(undefined)}
        />
        <span>{t.ofAll(most)}</span>
      </div>
    </fieldset>
  )
}
