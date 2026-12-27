import { useEffect, useState } from 'react'
import { loadWorld, type World } from './worldMap'

/** Loads the map file. It comes with the page, so it never has to wake up a server. */
export function useWorld() {
  const [world, setWorld] = useState<World>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let open = true // false once the visitor has left the page
    loadWorld().then(
      (loaded) => open && setWorld(loaded),
      () => open && setFailed(true),
    )
    return () => {
      open = false
    }
  }, [attempt])

  function tryAgain() {
    setFailed(false)
    setAttempt(attempt + 1)
  }

  return { world, failed, tryAgain }
}
