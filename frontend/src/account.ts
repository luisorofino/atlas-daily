import { useEffect, useState } from 'react'
import { inLanguage, texts } from './languages'

export type Account = {
  id?: number // the address of their profile
  username: string
  display_name: string
  // Empty until they choose one.
  language?: string | null
}
export type NewAccount = Account & { recovery_code: string }

const RETRY_EVERY = 3_000
const GIVE_UP_AFTER = 120_000

/** The session ended, for example because the password was changed elsewhere. */
export class LoggedOut extends Error {}

/** The backend didn't answer. It may be waking up, so trying again can work. */
export class NoAnswer extends Error {}

/** Sends something to the backend. Its explanation of what went wrong is thrown. */
export async function send<T>(method: string, path: string, body?: object): Promise<T> {
  let response
  try {
    response = await fetch(`/api${inLanguage(path)}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new NoAnswer(texts().noConnection)
  }
  if (response.status === 204) return undefined as T
  const answer = await response.json().catch(() => null)
  if (response.ok) return answer
  if (response.status === 401 && !path.startsWith('/auth/')) {
    throw new LoggedOut(answer?.detail)
  }
  if (typeof answer?.detail === 'string') throw new Error(answer.detail)
  // Without an explanation, the answer didn't come from our code but from the host.
  throw new NoAnswer(texts().notReady)
}

/** Who is logged in: undefined while we don't know yet, and null for nobody. */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>()

  useEffect(() => {
    const startedAt = Date.now()
    let timer: number | undefined
    let closed = false

    async function load() {
      let found: Account | null = null
      try {
        found = await send<Account | null>('GET', '/me')
      } catch {
        if (closed) return
        // The backend may be waking up. After a while the login form is more useful.
        if (Date.now() - startedAt < GIVE_UP_AFTER) {
          timer = window.setTimeout(load, RETRY_EVERY)
          return
        }
      }
      // Someone may have logged in while we waited. That is newer, so it stays.
      if (!closed) setAccount((current) => (current === undefined ? found : current))
    }
    load()

    return () => {
      closed = true
      window.clearTimeout(timer)
    }
  }, [])

  return [account, setAccount] as const
}
