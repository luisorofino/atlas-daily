import Icon from './Icon'

/** The box to find something in a list by its name, and what it found. */
export default function SearchBox({
  label,
  text,
  onChange,
}: {
  label: string
  text: string
  onChange: (text: string) => void
}) {
  return (
    <label className="search">
      <span className="hidden-text">{label}</span>
      <Icon name="search" />
      <input
        type="search"
        placeholder={label}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
