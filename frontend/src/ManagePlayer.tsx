import { useNavigate } from 'react-router'
import { send } from './account'
import DeleteDialog from './DeleteDialog'
import { Field, Form } from './Form'
import { texts } from './languages'

/** What the admin can do with another player. The backend checks that it is the admin. */
export default function ManagePlayer({
  id,
  name,
  onChanged,
}: {
  id: string
  name: string
  onChanged: () => void
}) {
  const t = texts().manage
  const navigate = useNavigate()
  const path = `/admin/players/${encodeURIComponent(id)}`
  return (
    <section className="panel manage">
      <h2>{t.title}</h2>
      <p className="count">{t.onlyYou}</p>
      <Form
        button={t.rename}
        onSend={async (fields) => {
          await send('PATCH', path, fields)
          onChanged()
        }}
      >
        <Field label={texts().account.newDisplayName} name="display_name" autoComplete="off" />
      </Form>
      <DeleteDialog
        button={t.delete}
        title={t.deleteTitle(name)}
        note={t.deleteNote}
        onDelete={async () => {
          await send('DELETE', path)
          navigate('/daily')
        }}
      />
    </section>
  )
}
