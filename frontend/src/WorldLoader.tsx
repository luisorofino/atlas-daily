import type { ReactNode } from 'react'
import { texts } from './languages'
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

  if (failed) return <Failed onRetry={tryAgain}>{texts().noMap}</Failed>
  return world ? children(world) : <Loading>{texts().loadingMap}</Loading>
}
