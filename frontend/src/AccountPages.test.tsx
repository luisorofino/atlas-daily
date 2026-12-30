import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'

const ana = { username: 'ana', display_name: 'Ana Banana' }

// What the pretend backend answers, by request, and what it was sent.
let answers: Record<string, () => Response>
let sent: Record<string, unknown>

beforeEach(() => {
  answers = {
    'GET /api/me': () => Response.json(null),
    'GET /api/auth/signup': () => Response.json({ mode: 'invite' }),
  }
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  sent = {}
  vi.stubGlobal('fetch', async (path: string, { method, body }: RequestInit) => {
    const request = `${method} ${path}`
    sent[request] = body && JSON.parse(String(body))
    return answers[request]()
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
const fill = async (label: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const refuse = (detail: unknown, status: number) => () =>
  Response.json({ detail }, { status })

test('logging in, after a wrong password, and out again', async () => {
  answers['POST /api/auth/login'] = refuse('The username or the password is wrong.', 401)
  open('/account')
  await fill('Username', 'ana')
  await fill('Password', 'not this one')
  click('Log in')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('The username or the password is wrong.')
  expect(screen.getByLabelText<HTMLInputElement>('Username').value).toBe('ana')

  answers['POST /api/auth/login'] = () => Response.json(ana)
  await fill('Password', 'plum tractor violin')
  click('Log in')
  await screen.findByRole('heading', { name: 'Ana Banana' })
  expect(sent['POST /api/auth/login']).toEqual({
    username: 'ana',
    password: 'plum tractor violin',
  })
  expect(screen.getByRole('link', { name: 'Profile' })).toBeDefined()

  answers['POST /api/auth/logout'] = () => new Response(null, { status: 204 })
  click('Log out')
  await screen.findByRole('heading', { name: 'Log in' })
})

test('the recovery code has to be saved before going on', async () => {
  answers['POST /api/auth/signup'] = () =>
    Response.json({ ...ana, recovery_code: '7KQM-X2RD' }, { status: 201 })
  open('/signup')
  await fill('Invite code', 'come in')
  await fill('Username', 'ana')
  await fill('Display name', 'Ana Banana')
  await fill('Password', 'plum tractor violin')
  click('Create account')

  await screen.findByText('7KQM-X2RD')
  const next = screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' })
  expect(next.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved it' }))
  fireEvent.click(next)
  await screen.findByRole('heading', { name: 'Ana Banana' })
})

test('signing up needs no invite code when it is open to anyone', async () => {
  answers['GET /api/auth/signup'] = () => Response.json({ mode: 'open' })
  open('/signup')
  await screen.findByRole('button', { name: 'Create account' })
  expect(screen.queryByLabelText('Invite code')).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'what we store about you' }))
  await screen.findByRole('heading', { name: 'Privacy' })
  screen.getByRole('heading', { name: 'Contact' })
})

test('when sign-up is closed, there is no form', async () => {
  answers['GET /api/auth/signup'] = () => Response.json({ mode: 'closed' })
  open('/signup')
  await screen.findByText(/no new accounts can be created/)
  expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull()
})

test('deleting your account asks for the password', async () => {
  answers['GET /api/me'] = () => Response.json(ana)
  answers['POST /api/me/delete'] = refuse('The password is wrong.', 403)
  open('/account')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete my account' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Delete your account?' }))
  const type = (value: string) =>
    fireEvent.change(dialog.getByLabelText('Password'), { target: { value } })
  type('not this one')
  fireEvent.click(dialog.getByRole('button', { name: 'Delete my account' }))
  expect((await dialog.findByRole('alert')).textContent).toBe('The password is wrong.')

  answers['POST /api/me/delete'] = () => new Response(null, { status: 204 })
  type('plum tractor violin')
  fireEvent.click(dialog.getByRole('button', { name: 'Delete my account' }))
  await screen.findByText(/have been deleted/)
  expect(sent['POST /api/me/delete']).toEqual({ password: 'plum tractor violin' })
  expect(screen.getByRole('heading', { name: 'Log in' })).toBeDefined()
})

test('recovering an account shows a new code', async () => {
  answers['POST /api/auth/recover'] = () =>
    Response.json({ ...ana, recovery_code: 'NEW-CODE' })
  open('/recover')
  await fill('Username', 'ana')
  await fill('Recovery code', '7KQM-X2RD')
  await fill('New password', 'seven quiet lanterns')
  click('Set new password')
  await screen.findByText('NEW-CODE')
})

test('the language of the account is used anywhere, and changing it is saved', async () => {
  answers['GET /api/me'] = () => Response.json({ ...ana, language: 'es' })
  answers['GET /api/me/dailies?lang=es'] = () => Response.json([])
  answers['GET /api/me/dailies'] = () => Response.json([])
  answers['PUT /api/me/language?lang=es'] = () => Response.json({ ...ana, language: 'en' })
  open('/account')
  const spanish = await screen.findByRole('group', { name: 'Idioma' })
  await waitFor(() => expect(localStorage.getItem('atlas-daily.language')).toBe('es'))

  fireEvent.click(within(spanish).getByRole('radio', { name: 'English' }))
  await screen.findByRole('group', { name: 'Language' })
  expect(sent['PUT /api/me/language?lang=es']).toEqual({ language: 'en' })
  await waitFor(() => expect(localStorage.getItem('atlas-daily.language')).toBe('en'))
})

test('if the language cannot be saved, it says so', async () => {
  answers['GET /api/me'] = () => Response.json(ana)
  answers['PUT /api/me/language'] = refuse('Not now.', 500)
  open('/account')
  fireEvent.click(await screen.findByRole('radio', { name: 'Español' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Not now.')
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'English' }).checked).toBe(true)
})

test('recovering an account keeps the code on the screen, whatever its language', async () => {
  answers['POST /api/auth/recover'] = () =>
    Response.json({ ...ana, language: 'es', recovery_code: 'NEW-CODE' })
  open('/recover')
  await fill('Username', 'ana')
  await fill('Recovery code', '7KQM-X2RD')
  await fill('New password', 'seven quiet lanterns')
  click('Set new password')
  await screen.findByText('NEW-CODE')
  fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved it' }))
  expect(screen.getByText('NEW-CODE')).toBeDefined()
  click('Continue')
  await screen.findByRole('group', { name: 'Idioma' })
})

test('changing the name and the password', async () => {
  answers['GET /api/me'] = () => Response.json(ana)
  answers['PATCH /api/me'] = () => Response.json({ ...ana, display_name: 'Ana B' })
  answers['POST /api/me/password'] = () => new Response(null, { status: 204 })
  open('/account')
  await fill('New display name', 'Ana B')
  click('Change name')
  await screen.findByRole('heading', { name: 'Ana B' })

  await fill('Current password', 'plum tractor violin')
  await fill('New password', 'seven quiet lanterns')
  click('Change password')
  await screen.findByText(/Your password has changed/)
  // The passwords don't stay in the page.
  const box = screen.getByLabelText<HTMLInputElement>('Current password')
  expect(box.value).toBe('')
})

test('the profile shows the streak of every daily', async () => {
  answers['GET /api/me'] = () => Response.json(ana)
  answers['GET /api/daily'] = () =>
    Response.json([
      { slug: 'classic', name: 'Classic' },
      { slug: 'map', name: 'On the map' },
    ])
  const history = (streak: number, best_streak: number) => () =>
    Response.json({ streak, best_streak, days: [] })
  answers['GET /api/daily/classic/history'] = history(3, 12)
  answers['GET /api/daily/map/history'] = history(0, 5)
  open('/account')

  const map = await screen.findByRole('heading', { name: 'On the map' })
  await screen.findByText('12')
  const numbers = within(map.closest('section')!)
    .getAllByRole('definition')
    .map((number) => number.textContent)
  expect(numbers).toEqual(['0', '5'])
})

test('answers that are not from our code get a clear message', async () => {
  answers['POST /api/auth/login'] = () => new Response('<h1>Bad gateway', { status: 502 })
  open('/account')
  await fill('Username', 'ana')
  await fill('Password', 'plum tractor violin')
  click('Log in')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('The server is not ready. Try again in a minute.')
})
