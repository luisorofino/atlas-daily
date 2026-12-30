import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { send, type Account, type NewAccount } from './account'
import Avatar from './Avatar'
import { useGet } from './daily'
import DeleteDialog from './DeleteDialog'
import { Field, Form, PasswordField } from './Form'
import LanguagePicker from './LanguagePicker'
import { texts } from './languages'
import { Failed, Loading } from './Notice'
import Option from './Option'
import YourDailies from './YourDailies'

type SetAccount = (account: Account | null) => void
type ChooseLanguage = (code: string) => Promise<void>

// Also scrolls to it, and screen readers read it. Outside the component, so that it only runs once.
const focusOnce = (message: HTMLElement | null) => message?.focus()

/** The login form, or your account when you are logged in. */
export function AccountPage({
  account,
  setAccount,
  chooseLanguage,
}: {
  account: Account | null | undefined
  setAccount: SetAccount
  chooseLanguage: ChooseLanguage
}) {
  const [deleted, setDeleted] = useState(false)
  if (account === undefined) {
    return (
      <Loading>{texts().loadingSlow}</Loading>
    )
  }
  return account ? (
    <YourAccount
      account={account}
      setAccount={setAccount}
      chooseLanguage={chooseLanguage}
      onDeleted={() => {
        setDeleted(true)
        setAccount(null)
      }}
    />
  ) : (
    <>
      {deleted && (
        <p tabIndex={-1} ref={focusOnce} className="narrow panel tinted yellow">
          {texts().account.deleted}
        </p>
      )}
      <LogIn
        setAccount={(account) => {
          setDeleted(false)
          setAccount(account)
        }}
        chooseLanguage={chooseLanguage}
      />
    </>
  )
}

function LogIn({
  setAccount,
  chooseLanguage,
}: {
  setAccount: SetAccount
  chooseLanguage: ChooseLanguage
}) {
  const t = texts().account
  return (
    <div className="narrow panel">
      <h1>{t.logIn}</h1>
      <Form
        button={t.logIn}
        onSend={async (fields) => {
          setAccount(await send<Account>('POST', '/auth/login', fields))
        }}
      >
        <Field label={t.username} name="username" autoComplete="username" />
        <PasswordField />
      </Form>
      <p>
        <Link to="/recover">{t.forgot}</Link>
      </p>
      <p>{t.noAccount}</p>
      <LanguagePicker onChoose={chooseLanguage} />
    </div>
  )
}

export function SignUp({
  account,
  setAccount,
}: {
  account: Account | null | undefined
  setAccount: SetAccount
}) {
  const [code, setCode] = useState('')
  if (code) return <RecoveryCode code={code} />
  if (account) return <Navigate to="/account" replace />
  // Once we know that nobody is logged in, the backend is awake.
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  return (
    <SignUpForm
      onCreated={({ recovery_code, ...created }) => {
        setCode(recovery_code)
        setAccount(created)
      }}
    />
  )
}

function SignUpForm({ onCreated }: { onCreated: (account: NewAccount) => void }) {
  const t = texts().account
  // Who can sign up is a setting of the backend: SIGN_UP.
  const { data, error, reload } = useGet<{ mode: 'open' | 'invite' | 'closed' }>('/auth/signup')
  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />
  if (data.mode === 'closed') {
    return (
      <div className="narrow panel">
        <h1>{t.signUp}</h1>
        <p>{t.closed}</p>
        <p>{t.haveAccount}</p>
      </div>
    )
  }

  return (
    <div className="narrow panel">
      <h1>{t.signUp}</h1>
      <Form
        button={t.create}
        onSend={async (fields) => {
          onCreated(await send<NewAccount>('POST', '/auth/signup', fields))
        }}
      >
        {data.mode === 'invite' && (
          <Field
            label={t.inviteCode}
            name="invite"
            autoComplete="off"
            hint={t.inviteHint}
          />
        )}
        <Field
          label={t.username}
          name="username"
          autoComplete="username"
          hint={t.usernameHint}
        />
        <Field
          label={t.displayName}
          name="display_name"
          autoComplete="nickname"
          hint={t.displayNameHint}
        />
        <PasswordField isNew />
      </Form>
      <p>{t.privacy}</p>
      <p>{t.haveAccount}</p>
    </div>
  )
}

export function Recover({ setAccount }: { setAccount: SetAccount }) {
  const t = texts().account
  const [recovered, setRecovered] = useState<NewAccount>()
  if (recovered) {
    const { recovery_code, ...account } = recovered
    return <RecoveryCode code={recovery_code} onDone={() => setAccount(account)} />
  }

  return (
    <div className="narrow panel">
      <h1>{t.forgotTitle}</h1>
      <p>{t.useCode}</p>
      <Form
        button={t.setPassword}
        onSend={async (fields) => {
          const { recovery_code, ...account } = await send<NewAccount>(
            'POST',
            '/auth/recover',
            fields,
          )
          setRecovered({ recovery_code, ...account })
          // Changing the language draws the page again, and the code would be gone. So
          // that waits until it is saved.
          setAccount({ ...account, language: null })
        }}
      >
        <Field label={t.username} name="username" autoComplete="username" />
        <Field label={t.recoveryCode} name="recovery_code" autoComplete="off" />
        <PasswordField label={t.newPassword} isNew />
      </Form>
    </div>
  )
}

/** The backend only keeps a hash of the code, so this is the one chance to save it. */
function RecoveryCode({ code, onDone }: { code: string; onDone?: () => void }) {
  const t = texts().account
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="narrow panel">
      <h1>{t.saveCode}</h1>
      <p>{t.onlyWayBack}</p>
      <p className="recovery-code">{code}</p>
      <div className="actions">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code)
            setCopied(true)
          }}
        >
          {t.copy}
        </button>
        <span role="status">{copied && t.copied}</span>
      </div>
      <div>
        <Option type="checkbox" checked={saved} onChange={setSaved}>
          {t.saved}
        </Option>
      </div>
      <button
        type="button"
        className="primary"
        disabled={!saved}
        onClick={() => {
          navigate('/account')
          onDone?.()
        }}
      >
        {t.continue}
      </button>
    </div>
  )
}

function YourAccount({
  account,
  setAccount,
  chooseLanguage,
  onDeleted,
}: {
  account: Account
  setAccount: SetAccount
  chooseLanguage: ChooseLanguage
  onDeleted: () => void
}) {
  const t = texts().account
  return (
    <>
      <div className="you-top">
        <Avatar name={account.display_name} />
        <div>
          <h1>{account.display_name}</h1>
          <p className="count">{t.username}: {account.username}</p>
          {account.id && (
            <p>
              <Link to={`/players/${account.id}`}>{texts().player.seeProfile}</Link>
            </p>
          )}
        </div>
      </div>
      <LanguagePicker onChoose={chooseLanguage} />
      <YourDailies />
      <div className="side-by-side">
        <div className="column">
          <section className="panel">
            <h2>{t.displayName}</h2>
            <Form
              button={t.changeName}
              onSend={async (fields) => {
                setAccount(await send<Account>('PATCH', '/me', fields))
                return t.nameChanged
              }}
            >
              <Field
                label={t.newDisplayName}
                name="display_name"
                autoComplete="nickname"
                hint={t.othersSee}
              />
            </Form>
          </section>
          <section className="panel">
            <h2>{t.logOut}</h2>
            <Form
              button={t.logOut}
              onSend={async () => {
                await send('POST', '/auth/logout')
                setAccount(null)
              }}
            >
              <p>{t.thisDevice}</p>
            </Form>
          </section>
        </div>
        <section className="panel">
          <h2>{t.password}</h2>
          <Form
            button={t.changePassword}
            onSend={async (fields) => {
              await send('POST', '/me/password', fields)
              return t.passwordChanged
            }}
          >
            <PasswordField label={t.currentPassword} name="current" />
            <PasswordField label={t.newPassword} isNew />
          </Form>
        </section>
      </div>
      <section className="panel delete-account">
        <h2>{t.deleteAccount}</h2>
        <p>{t.deleteNote}</p>
        <DeleteDialog
          button={t.deleteAccount}
          title={t.deleteTitle}
          note={t.deleteConfirm}
          onDelete={async (fields) => {
            await send('POST', '/me/delete', { password: fields.password_to_delete })
            onDeleted()
          }}
        >
          {/* Another name than the box above, which is on the same page. */}
          <PasswordField name="password_to_delete" />
        </DeleteDialog>
      </section>
    </>
  )
}
