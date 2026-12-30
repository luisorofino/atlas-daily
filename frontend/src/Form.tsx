import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { texts } from './languages'
import Option from './Option'

const SLOW_AFTER = 3_000

/**
 * A form that sends its fields to the backend.
 * `onSend` gets the text of each field by name. An error it throws is shown.
 */
export function Form({
  button,
  danger = false,
  beside,
  onSend,
  children,
}: {
  button: string
  // For what can't be undone.
  danger?: boolean
  // Next to the button, such as another one to cancel.
  beside?: ReactNode
  onSend: (fields: Record<string, string>) => Promise<string | void>
  children?: ReactNode
}) {
  const [sending, setSending] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const message = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!sending) return
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [sending])

  useEffect(() => {
    if (error) message.current?.focus()
  }, [error])

  async function submit(form: HTMLFormElement) {
    const fields: Record<string, string> = {}
    for (const [name, value] of new FormData(form)) fields[name] = String(value)
    setSending(true)
    setError('')
    setDone('')
    try {
      const text = await onSend(fields)
      if (text) {
        setDone(text)
        form.reset()
      }
    } catch (reason) {
      setError((reason as Error).message)
    }
    setSending(false)
  }

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault() // stay on the page
        if (!sending) submit(event.currentTarget)
      }}
    >
      {children}
      <div className="actions">
        {beside}
        <button type="submit" className={danger ? 'danger' : 'primary'} aria-disabled={sending}>
          {button}
        </button>
      </div>
      {error && (
        <p ref={message} tabIndex={-1} role="alert" className="form-error">
          {error}
        </p>
      )}
      <p role="status">
        {slow ? texts().wakingUp : done}
      </p>
    </form>
  )
}

/** A text box with its label, and a hint if it needs one. */
export function Field({
  label,
  hint,
  name,
  ...input
}: { label: string; hint?: string; name: string } & ComponentProps<'input'>) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="text"
        required
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={hint && `${name}-hint`}
        {...input}
      />
      {hint && (
        <p id={`${name}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  )
}

/** A password box that can show what is typed, instead of asking for it twice. */
export function PasswordField({
  label = texts().account.password,
  name = 'password',
  isNew = false,
}: {
  label?: string
  name?: string
  isNew?: boolean
}) {
  const [shown, setShown] = useState(false)
  return (
    <>
      {/* autoComplete tells password managers whether to fill one in or suggest one. */}
      <Field
        label={label}
        name={name}
        type={shown ? 'text' : 'password'}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        hint={
          isNew ? texts().account.passwordHint : undefined
        }
      />
      <Option type="checkbox" checked={shown} onChange={setShown}>
        {texts().account.show(label)}
      </Option>
    </>
  )
}
