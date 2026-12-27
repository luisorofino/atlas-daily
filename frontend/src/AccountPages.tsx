import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { send, type Account, type NewAccount } from './account'
import Avatar from './Avatar'
import { Field, Form, PasswordField } from './Form'
import { Loading } from './Notice'
import Option from './Option'
import YourDailies from './YourDailies'

type SetAccount = (account: Account | null) => void

/** The login form, or your account when you are logged in. */
export function AccountPage({
  account,
  setAccount,
}: {
  account: Account | null | undefined
  setAccount: SetAccount
}) {
  if (account === undefined) {
    return (
      <Loading>Loading… If the server was asleep, this can take about a minute.</Loading>
    )
  }
  return account ? (
    <YourAccount account={account} setAccount={setAccount} />
  ) : (
    <LogIn setAccount={setAccount} />
  )
}

function LogIn({ setAccount }: { setAccount: SetAccount }) {
  return (
    <div className="narrow panel">
      <h1>Log in</h1>
      <Form
        button="Log in"
        onSend={async (fields) => {
          setAccount(await send<Account>('POST', '/auth/login', fields))
        }}
      >
        <Field label="Username" name="username" autoComplete="username" />
        <PasswordField />
      </Form>
      <p>
        <Link to="/recover">I forgot my password</Link>
      </p>
      <p>
        No account yet? <Link to="/signup">Sign up</Link> with an invite code. You don’t
        need an account to practise.
      </p>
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

  return (
    <div className="narrow panel">
      <h1>Sign up</h1>
      <Form
        button="Create account"
        onSend={async (fields) => {
          const { recovery_code, ...created } = await send<NewAccount>(
            'POST',
            '/auth/signup',
            fields,
          )
          setCode(recovery_code)
          setAccount(created)
        }}
      >
        <Field label="Invite code" name="invite" autoComplete="off" />
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          hint="Only for logging in. Nobody else sees it."
        />
        <Field
          label="Display name"
          name="display_name"
          autoComplete="nickname"
          hint="Other players see this one, so it can’t be your username. You can change it later."
        />
        <PasswordField isNew />
      </Form>
      <p>
        Already have an account? <Link to="/account">Log in</Link>
      </p>
    </div>
  )
}

export function Recover({ setAccount }: { setAccount: SetAccount }) {
  const [code, setCode] = useState('')
  if (code) return <RecoveryCode code={code} />

  return (
    <div className="narrow panel">
      <h1>Forgot your password?</h1>
      <p>
        Use the recovery code you got when you signed up. It works once: you will get a new
        one.
      </p>
      <Form
        button="Set new password"
        onSend={async (fields) => {
          const { recovery_code, ...recovered } = await send<NewAccount>(
            'POST',
            '/auth/recover',
            fields,
          )
          setCode(recovery_code)
          setAccount(recovered)
        }}
      >
        <Field label="Username" name="username" autoComplete="username" />
        <Field label="Recovery code" name="recovery_code" autoComplete="off" />
        <PasswordField label="New password" isNew />
      </Form>
    </div>
  )
}

/** The backend only keeps a hash of the code, so this is the one chance to save it. */
function RecoveryCode({ code }: { code: string }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="narrow panel">
      <h1>Save your recovery code</h1>
      <p>
        If you forget your password, this code is the only way back into your account. We
        can’t show it again.
      </p>
      <p className="recovery-code">{code}</p>
      <div className="actions">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code)
            setCopied(true)
          }}
        >
          Copy
        </button>
        <span role="status">{copied && 'Copied. Now paste it somewhere safe.'}</span>
      </div>
      <div>
        <Option type="checkbox" checked={saved} onChange={setSaved}>
          I have saved it
        </Option>
      </div>
      <button
        type="button"
        className="primary"
        disabled={!saved}
        onClick={() => navigate('/account')}
      >
        Continue
      </button>
    </div>
  )
}

function YourAccount({
  account,
  setAccount,
}: {
  account: Account
  setAccount: SetAccount
}) {
  return (
    <>
      <div className="you-top">
        <Avatar name={account.display_name} />
        <div>
          <h1>{account.display_name}</h1>
          <p className="count">Username: {account.username}</p>
        </div>
      </div>
      <YourDailies />
      <div className="side-by-side">
        <div className="column">
          <section className="panel">
            <h2>Display name</h2>
            <Form
              button="Change name"
              onSend={async (fields) => {
                setAccount(await send<Account>('PATCH', '/me', fields))
                return 'Your name has changed.'
              }}
            >
              <Field
                label="New display name"
                name="display_name"
                autoComplete="nickname"
                hint="Other players see this name."
              />
            </Form>
          </section>
          <section className="panel">
            <h2>Log out</h2>
            <Form
              button="Log out"
              onSend={async () => {
                await send('POST', '/auth/logout')
                setAccount(null)
              }}
            >
              <p>On this device only. Your days and your streak stay.</p>
            </Form>
          </section>
        </div>
        <section className="panel">
          <h2>Password</h2>
          <Form
            button="Change password"
            onSend={async (fields) => {
              await send('POST', '/me/password', fields)
              return 'Your password has changed. Other devices have been logged out.'
            }}
          >
            <PasswordField label="Current password" name="current" />
            <PasswordField label="New password" isNew />
          </Form>
        </section>
      </div>
    </>
  )
}
