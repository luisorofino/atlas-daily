import { texts } from './languages'
import type { Place } from './usePlaces'

/** Without the map, what you have already said is only here. */
export default function NamedSoFar({ right, wrong }: { right: Place[]; wrong: Place[] }) {
  return (
    <ul className="named" aria-label={texts().games.named}>
      {right.map(({ code, name }) => (
        <li key={code} className="right">
          ✓ {name}
        </li>
      ))}
      {wrong.map(({ code, name }) => (
        <li key={code} className="wrong">
          ✗ {name}
        </li>
      ))}
    </ul>
  )
}
