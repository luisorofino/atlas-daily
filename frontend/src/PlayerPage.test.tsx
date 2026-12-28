import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'

const ANA = { id: 1, username: 'ana', display_name: 'Ana' }
const DAILY = { slug: 'classic', name: 'Classic', length: 10 }
const BEN = {
  name: 'Ben',
  you: false,
  dailies: [
    { ...DAILY, days: 2, streak: 1, best_streak: 4, average: 6.5, best: { score: 8, seconds: 65 } },
    {
      ...DAILY,
      slug: 'map',
      name: 'On the map',
      days: 0,
      streak: 0,
      best_streak: 0,
      average: null,
      best: null,
    },
  ],
  quizzes: 1,
  results: [{ slug: 'three', title: 'Three', found: 2, answers: 3, seconds: 20, place: 1 }],
  made: [{ slug: 'mine', title: 'Beaches' }],
}
const row = { place: 1, name: 'Ben', score: 8, seconds: 65, you: false }

let answers: Record<string, () => Response>

beforeEach(() => {
  localStorage.clear()
  answers = {
    '/api/me': () => Response.json(ANA),
    '/api/players/2': () => Response.json(BEN),
    '/api/daily/classic': () =>
      Response.json({
        ...DAILY,
        description: '',
        kinds: ['flag'],
        day: '2027-01-03',
        status: 'not started',
        score: 0,
        seconds: 0,
        question: null,
        review: [],
      }),
    '/api/daily/classic/history': () =>
      Response.json({ streak: 0, best_streak: 0, days: [] }),
    '/api/daily/classic/leaderboard': () =>
      Response.json({ day: '2027-01-03', players: 1, rows: [{ ...row, player: 2 }] }),
  }
  vi.stubGlobal('fetch', async (url: string) => answers[url.split('?')[0]]())
  vi.stubGlobal('scrollTo', () => {})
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

test('a name in a leaderboard opens the stats of that player', async () => {
  open('/daily/classic')
  fireEvent.click(await screen.findByRole('link', { name: 'Ben' }))
  await screen.findByRole('heading', { name: 'Ben', level: 1 })

  const card = (name: string) =>
    within(screen.getByRole('heading', { name }).closest('section')!)
      .getAllByRole('definition')
      .map((one) => one.textContent)
  expect(card('Classic')).toEqual(['1', '4', '2', '6.5', '8 of 10, 1:05'])
  expect(card('On the map')).toEqual(['0', '0', '0', '–', '–'])
  expect(screen.getByText('2/3')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Three' }).getAttribute('href')).toBe('/quizzes/three')
  expect(screen.getByRole('link', { name: 'Beaches' })).toBeTruthy()
  expect(screen.queryByText(/how the other players see you/)).toBeNull()
})

test('visitors see the names, but not the profiles', async () => {
  answers['/api/me'] = () => Response.json(null)
  answers['/api/daily/classic/leaderboard'] = () =>
    Response.json({ day: '2027-01-03', players: 1, rows: [{ ...row, player: null }] })
  open('/daily/classic')
  await screen.findByText('Ben')
  expect(screen.queryByRole('link', { name: 'Ben' })).toBeNull()
  cleanup()
  open('/players/2')
  await screen.findByText('You need an account to see the profiles of the players.')
})

test('your own profile says that it is how others see you', async () => {
  answers['/api/players/1'] = () =>
    Response.json({ ...BEN, name: 'Ana', you: true, quizzes: 0, results: [], made: [] })
  open('/players/1')
  await screen.findByText(/how the other players see you/)
  expect(screen.getByText('No quiz played with a clock yet.')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: /Quizzes they made/ })).toBeNull()
})

test('a player that does not exist', async () => {
  answers['/api/players/9'] = () =>
    Response.json({ detail: 'This player doesn’t exist.' }, { status: 404 })
  open('/players/9')
  expect((await screen.findByRole('alert')).textContent).toMatch('This player doesn’t exist.')
})
