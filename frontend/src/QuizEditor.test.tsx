import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { place } from './testPlaces'

const PLACES = [
  place('Laos', 'sovereign', 'Asia', ['Vientiane']),
  place('Peru', 'sovereign', 'Americas', ['Lima']),
]
const RECIPE = {
  categories: ['sovereign'],
  regions: [],
  picked: null,
  words: null,
  cut: null,
  answer: 'name',
  clue: 'list',
}
const SAVED = {
  slug: 'mine',
  title: 'Two countries',
  language: 'en',
  seconds: 60,
  answers: 2,
  answer: 'name',
  clue: 'list',
  difficulty: 'hard',
  author: 'Ana',
  is_public: true,
  mine: true,
  can_delete: true,
  best: null,
  codes: ['Laos', 'Peru'],
  recipe: RECIPE,
}

let account: object | null
let saved: typeof SAVED
let sent: { method: string; path: string; body: unknown }[]

beforeEach(() => {
  account = { username: 'ana', display_name: 'Ana' }
  saved = SAVED
  sent = []
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  vi.stubGlobal('fetch', async (url: string, options: RequestInit = {}) => {
    const path = url.split('?')[0]
    const method = options.method ?? 'GET'
    if (method !== 'GET' && !path.endsWith('/preview')) {
      sent.push({ method, path, body: options.body && JSON.parse(String(options.body)) })
    }
    if (method === 'DELETE') return new Response(null, { status: 204 })
    const answers: Record<string, unknown> = {
      '/api/me': account,
      '/api/places': PLACES,
      '/api/quizzes': method === 'GET' ? [] : saved,
      '/api/quizzes/preview': ['Laos', 'Peru'],
      '/api/quizzes/mine': saved,
      '/api/quizzes/mine/leaderboard': { players: 0, rows: [] },
    }
    return new Response(JSON.stringify(answers[path]))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

test('making a quiz sends its recipe and opens it', async () => {
  open('/quizzes/new')
  fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'With L' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Starts with…' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Letters' }), { target: { value: 'l' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Only me' }))
  expect((screen.getByRole('radio', { name: 'Medium' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Extreme' }))
  await screen.findByText('2 answers.')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('heading', { name: 'Two countries' })).toBeTruthy()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/api/quizzes',
      body: {
        title: 'With L',
        seconds: 60,
        is_public: false,
        difficulty: 'extreme',
        recipe: { ...RECIPE, words: { field: 'name', how: 'starts', text: 'l' } },
      },
    },
  ])
})

test('it warns before a change that clears the high scores', async () => {
  open('/quizzes/mine/edit')
  const warning = () => screen.queryByText(/clears the high scores/)
  fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Another' } })
  expect((screen.getByRole('radio', { name: 'Hard' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Easy' }))
  expect(warning()).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'The map' }))
  expect(warning()).toBeTruthy()
})

test('with capitals to see, the answer can only be the name', async () => {
  open('/quizzes/new')
  fireEvent.click(await screen.findByRole('radio', { name: 'Its capital' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Capitals, one by one' }))
  expect(screen.queryByRole('radio', { name: 'Its capital' })).toBeNull()
  const name = screen.getByRole('radio', { name: 'The name of the place' })
  expect((name as HTMLInputElement).checked).toBe(true)
})

test('deleting asks first', async () => {
  open('/quizzes/mine')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  expect(sent).toEqual([])
  fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!)
  expect(await screen.findByRole('heading', { name: 'Quizzes' })).toBeTruthy()
  expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'DELETE /api/quizzes/mine',
  ])
})

test('without an account, or if it is not yours, there is no form', async () => {
  account = null
  open('/quizzes/new')
  expect(await screen.findByText('You need an account to make quizzes.')).toBeTruthy()
  cleanup()

  account = { username: 'ben', display_name: 'Ben' }
  saved = { ...SAVED, mine: false }
  open('/quizzes/mine/edit')
  expect(
    await screen.findByText('Only the person who made this quiz can change it.'),
  ).toBeTruthy()
})
