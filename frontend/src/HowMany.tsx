import { useState } from 'react'
import { texts } from './languages'
import Option from './Option'

const PRESETS = [10, 20, 'all'] as const

/** Choose 10, 20, all of them, or type another number from 1 to `most`. */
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
  const [other, setOther] = useState(() => !PRESETS.some((preset) => preset === value))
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
      {PRESETS.map((preset) => (
        <Option
          key={preset}
          type="radio"
          group="howMany"
          look="chip"
          checked={!other && value === preset}
          onChange={() => {
            setOther(false)
            onChange(preset)
          }}
        >
          {preset === 'all' ? t.all : preset}
        </Option>
      ))}
      <Option
        type="radio"
        group="howMany"
        look="chip"
        checked={other}
        onChange={() => setOther(true)}
      >
        {t.other}
      </Option>
      {other && (
        <div>
          <input
            type="number"
            inputMode="numeric"
            aria-label={t.typeHowMany}
            min={Math.min(1, most)}
            max={most}
            value={typed ?? (value === 'all' ? most : Math.min(value, most))}
            onChange={(event) => type(event.target.value)}
            onBlur={() => setTyped(undefined)}
          />
          <span>{t.ofAll(most)}</span>
        </div>
      )}
    </fieldset>
  )
}
