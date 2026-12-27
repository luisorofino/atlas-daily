import type { ReactNode } from 'react'
import { useWorld } from './useWorld'
import type { World } from './worldMap'

/** Shows the waiting and failure messages, then hands over the map file. */
export default function WorldLoader({
  children,
}: {
  children: (world: World) => ReactNode
}) {
  const { world, failed, tryAgain } = useWorld()

  if (failed) {
    return (
      <div role="alert">
        <p>The map could not be loaded.</p>
        <button onClick={tryAgain}>Try again</button>
      </div>
    )
  }
  return world ? children(world) : <p>Loading the map…</p>
}
