import { useRef, useState } from 'react'
import { LoggedOut, send } from './account'
import type { DailyState } from './daily'
import Icon from './Icon'
import { texts } from './languages'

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
  const t = texts().challenge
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
        {texts().round.stop}
      </button>
      <dialog ref={dialog} aria-labelledby="stop-title">
        <h2 id="stop-title">{t.stopTitle}</h2>
        <ul>
          <li>{t.stopNoReplay}</li>
          <li>{t.stopNoRanking}</li>
          <li>{t.stopStreak}</li>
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
            {t.keepPlaying}
          </button>
          <button type="button" className="danger" aria-disabled={stopping || undefined} onClick={stop}>
            {t.stopForToday}
          </button>
        </div>
      </dialog>
    </>
  )
}
