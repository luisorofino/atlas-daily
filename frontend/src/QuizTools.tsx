import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { send } from './account'
import { texts } from './languages'
import type { Quiz } from './quizzes'

/** What you can do with a quiz besides playing it: share, change or delete it. */
export default function QuizTools({ quiz }: { quiz: Quiz }) {
  const t = texts().maker
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function copy() {
    const address = `${window.location.origin}/quizzes/${quiz.slug}`
    try {
      await navigator.clipboard.writeText(address)
      setCopied(t.copied)
    } catch {
      setCopied(address) // the browser doesn't allow it: show it instead
    }
  }

  async function remove() {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      await send('DELETE', `/quizzes/${quiz.slug}`)
      navigate('/quizzes')
    } catch (problem) {
      setError((problem as Error).message)
      setDeleting(false)
    }
  }

  return (
    <div className="actions quiz-tools">
      {quiz.is_public && (
        <button type="button" onClick={copy}>
          {t.copy}
        </button>
      )}
      {quiz.mine && <Link to={`/quizzes/${quiz.slug}/edit`}>{t.change}</Link>}
      {quiz.can_delete && (
        <button type="button" className="danger" onClick={() => dialog.current!.showModal()}>
          {t.delete}
        </button>
      )}
      <span role="status">{copied}</span>
      {quiz.can_delete && (
        <dialog ref={dialog} aria-labelledby="delete-title">
          <h2 id="delete-title">{t.deleteTitle(quiz.title)}</h2>
          <p>{t.deleteNote}</p>
          <p role="alert" className="form-error">
            {error}
          </p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => dialog.current!.close()}>
              {t.keep}
            </button>
            <button
              type="button"
              className="danger"
              aria-disabled={deleting || undefined}
              onClick={remove}
            >
              {t.delete}
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}
