import Option from './Option'

/** Radio buttons: the values with their texts. */
export default function Pick<Value extends string>({
  group,
  value,
  options,
  onPick,
}: {
  group: string
  value: Value
  options: Partial<Record<Value, string>>
  onPick: (value: Value) => void
}) {
  return Object.entries<string | undefined>(options).map(([key, text]) => (
    <Option
      key={key}
      type="radio"
      group={group}
      look="chip"
      checked={value === key}
      onChange={() => onPick(key as Value)}
    >
      {text}
    </Option>
  ))
}
