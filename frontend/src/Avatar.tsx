import { tintOf } from './tints'

/** The first letter of a player's name, on the colour that belongs to that name. */
export default function Avatar({ name }: { name: string }) {
  return (
    <span className={`avatar ${tintOf(name)}`} aria-hidden="true">
      {[...name][0].toUpperCase()}
    </span>
  )
}
