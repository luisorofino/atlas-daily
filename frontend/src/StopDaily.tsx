import { useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import type { DailyState } from './daily'

/** The button to give up, which asks for confirmation first. */
export default function StopDaily({
  day,
  path,
  onStopped,
  onLoggedOut,
}: {
  day: string
  path: string
  onStopped: (daily: DailyState) => void
  onLoggedOut: () => void
}) {
  // The browser's own dialog: it keeps the keyboard inside, and Escape closes it.
  const dialog = useRef<HTMLDialogElement>(null)
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState('')

  async function stop() {
    if (stopping) return
    setStopping(true)
    setError('')
    try {
      onStopped(await send<DailyState>('POST', `${path}/stop`, { day }))
    } catch (problem) {
      if (problem instanceof LoggedOut) return onLoggedOut()
      setError((problem as Error).message)
      setStopping(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => dialog.current!.showModal()}>
        Stop
      </button>
      <dialog ref={dialog} aria-labelledby="stop-title">
        <h2 id="stop-title">Stop this daily?</h2>
        <p>
          You can’t play it again today, because you will see the answers. It won’t count
          for the leaderboard, and your streak ends.
        </p>
        <p role="alert" className="form-error">
          {error}
        </p>
        <div className="actions">
          <button
            type="button"
            className="primary"
            onClick={() => dialog.current!.close()}
          >
            Keep playing
          </button>
          <button type="button" aria-disabled={stopping || undefined} onClick={stop}>
            Stop for today
          </button>
        </div>
      </dialog>
    </>
  )
}
