import { useId, useRef, type ReactNode } from 'react'
import { Form } from './Form'
import { texts } from './languages'

/** A button to delete something for good. It asks first, and shows what goes wrong. */
export default function DeleteDialog({
  button,
  title,
  note,
  onDelete,
  children,
}: {
  button: string
  title: string
  note: string
  onDelete: (fields: Record<string, string>) => Promise<void>
  // What has to be filled in to go on, such as the password.
  children?: ReactNode
}) {
  const id = useId()
  // The browser's own dialog: it keeps the keyboard inside, and Escape closes it.
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="danger" onClick={() => dialog.current!.showModal()}>
        {button}
      </button>
      <dialog ref={dialog} aria-labelledby={id}>
        <h2 id={id}>{title}</h2>
        <p>{note}</p>
        <Form
          button={button}
          danger
          beside={
            <button type="button" className="primary" onClick={() => dialog.current!.close()}>
              {texts().cancel}
            </button>
          }
          onSend={onDelete}
        >
          {children}
        </Form>
      </dialog>
    </>
  )
}
