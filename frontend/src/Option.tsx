import type { ReactNode } from 'react'

/** A checkbox or radio button with its text. Clicking anywhere on it works. */
export default function Option({
  type,
  group,
  checked,
  onChange,
  look = '',
  children,
}: {
  type: 'checkbox' | 'radio'
  // Radio buttons with the same group switch each other off.
  group?: string
  checked: boolean
  onChange: (checked: boolean) => void
  // "tile" for a big one, "chip" for a small one, or a plain line of text.
  look?: string
  children: ReactNode
}) {
  return (
    <label className={`option ${look}`}>
      <input
        type={type}
        name={group}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  )
}
