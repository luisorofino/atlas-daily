import type { ReactNode } from 'react'
import { Failed, Loading } from './Notice'
import { useWorld } from './useWorld'
import type { World } from './worldMap'

/** Shows the waiting and failure messages, then hands over the map file. */
export default function WorldLoader({
  children,
}: {
  children: (world: World) => ReactNode
}) {
  const { world, failed, tryAgain } = useWorld()

  if (failed) return <Failed onRetry={tryAgain}>The map could not be loaded.</Failed>
  return world ? children(world) : <Loading>Loading the map…</Loading>
}
