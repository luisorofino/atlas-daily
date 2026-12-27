import { useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import type { DailyState } from './daily'
import Icon from './Icon'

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
      <button type="button" className="stop" onClick={() => dialog.current!.showModal()}>
        <Icon name="close" />
        Stop
      </button>
      <dialog ref={dialog} aria-labelledby="stop-title">
        <h2 id="stop-title">Stop this daily?</h2>
        <ul>
          <li>You will see the answers, so you can’t play it again today.</li>
          <li>It won’t count for the leaderboard.</li>
          <li>Your streak ends.</li>
        </ul>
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
          <button type="button" className="danger" aria-disabled={stopping || undefined} onClick={stop}>
            Stop for today
          </button>
        </div>
      </dialog>
    </>
  )
}
