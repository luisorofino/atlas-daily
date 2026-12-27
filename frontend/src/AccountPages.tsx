import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { send, type Account, type NewAccount } from './account'
import Avatar from './Avatar'
import { Field, Form, PasswordField } from './Form'
import { texts } from './languages'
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
      <Loading>{texts().loadingSlow}</Loading>
    )
  }
  return account ? (
    <YourAccount account={account} setAccount={setAccount} />
  ) : (
    <LogIn setAccount={setAccount} />
  )
}

function LogIn({ setAccount }: { setAccount: SetAccount }) {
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
  const t = texts().account
  const [code, setCode] = useState('')
  if (code) return <RecoveryCode code={code} />
  if (account) return <Navigate to="/account" replace />

  return (
    <div className="narrow panel">
      <h1>{t.signUp}</h1>
      <Form
        button={t.create}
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
        <Field label={t.inviteCode} name="invite" autoComplete="off" />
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
      <p>{t.haveAccount}</p>
    </div>
  )
}

export function Recover({ setAccount }: { setAccount: SetAccount }) {
  const t = texts().account
  const [code, setCode] = useState('')
  if (code) return <RecoveryCode code={code} />

  return (
    <div className="narrow panel">
      <h1>{t.forgotTitle}</h1>
      <p>{t.useCode}</p>
      <Form
        button={t.setPassword}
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
        <Field label={t.username} name="username" autoComplete="username" />
        <Field label={t.recoveryCode} name="recovery_code" autoComplete="off" />
        <PasswordField label={t.newPassword} isNew />
      </Form>
    </div>
  )
}

/** The backend only keeps a hash of the code, so this is the one chance to save it. */
function RecoveryCode({ code }: { code: string }) {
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
        onClick={() => navigate('/account')}
      >
        {t.continue}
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
  const t = texts().account
  return (
    <>
      <div className="you-top">
        <Avatar name={account.display_name} />
        <div>
          <h1>{account.display_name}</h1>
          <p className="count">{t.username}: {account.username}</p>
        </div>
      </div>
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
    </>
  )
}
