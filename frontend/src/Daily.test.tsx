import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { addDays, formatDay, formatTime, type DailyState } from './daily'
import { place } from './testPlaces'

// A map with nothing on it. How it draws is tested in worldMap.test.ts.
const layer = { type: 'GeometryCollection', geometries: [] }
const world = {
  type: 'Topology',
  arcs: [],
  objects: { places: layer, markers: layer },
}

const fresh: DailyState = {
  slug: 'classic',
  name: 'Classic',
  kinds: ['flag', 'capital'],
  description: '2 questions.',
  length: 2,
  day: '2027-01-03',
  status: 'not started',
  score: 0,
  seconds: 0,
  question: null,
  review: [],
}
const first: DailyState = {
  ...fresh,
  status: 'playing',
  question: {
    number: 1,
    kind: 'flag',
    place: null,
    flag: 'abc',
    shape: null,
    typed: false,
    options: ['Spain', 'France', 'Italy', 'Malta'],
  },
}
const second: DailyState = {
  ...first,
  score: 1,
  seconds: 65,
  question: {
    number: 2,
    kind: 'capital',
    place: 'Peru',
    flag: null,
    shape: null,
    typed: false,
    options: ['Quito', 'Lima', 'La Paz', 'Bogotá'],
  },
}
const finished: DailyState = {
  ...second,
  status: 'finished',
  question: null,
  seconds: 70,
  review: [
    {
      number: 1,
      kind: 'flag',
      place: 'Spain',
      flag: 'abc',
      shape: 'abc',
      choice: 'Spain',
      answer: 'Spain',
      right: true,
    },
    {
      number: 2,
      kind: 'capital',
      place: 'Peru',
      flag: 'def',
      shape: 'def',
      choice: 'Quito',
      answer: 'Lima',
      right: false,
    },
  ],
}

// What the pretend backend answers, by request, and what it was sent.
let answers: Record<string, () => Response | Promise<Response>>
let sent: { request: string; body: unknown }[]

const DAILY = '/api/daily/classic'
const POST_ANSWER = `POST ${DAILY}/answers`

beforeEach(() => {
  // The pretend browser of the tests has no dialogs that open.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  answers = {
    'GET /api/daily': () =>
      Response.json([
        fresh,
        { ...fresh, slug: 'map', name: 'On the map', status: 'playing' },
      ]),
    'GET /api/places?v=5': () =>
      Response.json([place('Spain', 'sovereign', 'Europe', [], { code: 'ES' })]),
    'GET /map/world.json': () => Response.json(world),
    'GET /api/me': () => Response.json({ username: 'ana', display_name: 'The Ana' }),
    [`GET ${DAILY}`]: () => Response.json(fresh),
    [`POST ${DAILY}/start`]: () => Response.json(first),
    [`GET ${DAILY}/leaderboard?day=2027-01-03`]: () =>
      Response.json({
        day: '2027-01-03',
        players: 1,
        rows: [{ place: 1, name: 'The Ana', score: 1, seconds: 70, you: true }],
      }),
    [`GET ${DAILY}/leaderboard?day=2027-01-02`]: () =>
      Response.json({ day: '2027-01-02', players: 0, rows: [] }),
    [`GET ${DAILY}/history`]: () =>
      Response.json({
        streak: 1,
        best_streak: 4,
        days: [{ day: '2027-01-02', score: 1, length: 3, seconds: null }],
      }),
  }
  sent = []
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const { method = 'GET', body } = init ?? {}
    const request = `${method} ${path}`
    sent.push({ request, body: body && JSON.parse(String(body)) })
    return answers[request]()
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const open = (path = '/daily/classic') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }))
const reply = (right: boolean, answer: string, daily: DailyState) => () =>
  Response.json({ right, answer, daily })

test('playing the daily until the result', async () => {
  open()
  await click('Start')
  await screen.findByText('Whose flag is this?')
  // Nothing else on the page may distract or help.
  expect(screen.queryByRole('heading', { name: 'Leaderboard' })).toBeNull()

  answers[POST_ANSWER] = reply(true, 'Spain', second)
  await click('Spain')
  await screen.findByText('✓ Right!')
  expect(sent.at(-1)).toEqual({
    request: POST_ANSWER,
    body: { day: '2027-01-03', number: 1, choice: 'Spain' },
  })
  // The next question waits until the player goes on.
  expect(screen.getByText('Whose flag is this?')).toBeDefined()
  await click('Next')
  await screen.findByText('What is the capital of Peru?')

  answers[POST_ANSWER] = reply(false, 'Lima', finished)
  await click('Quito')
  await screen.findByText('✗ Wrong. The answer is Lima.')
  expect(screen.getByRole('button', { name: /^Lima.*right answer$/ })).toBeDefined()
  await click('See result')
  await screen.findByRole('heading', { name: 'You got 1 of 2 in 1:10' })
  expect(screen.getByText('✗ You answered Quito')).toBeDefined()
  await screen.findByText('The Ana (you)')
})

test('only the first click on an option is sent', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(first)
  answers[POST_ANSWER] = () => new Promise(() => {}) // the server is slow
  open()
  await click('Spain')
  await click('France')
  await click('Spain')

  expect(sent.filter(({ request }) => request === POST_ANSWER)).toHaveLength(1)
})

test('coming back continues at the current question, with the clock running', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(second)
  open()
  await screen.findByRole('heading', { name: 'Question 2 of 2' })
  expect(screen.getByRole('timer').textContent).toBe('1:05')
})

test('after a lost connection, the backend says where to continue', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(first)
  answers[POST_ANSWER] = () => Promise.reject(new TypeError('offline'))
  open()
  await click('Spain')
  await screen.findByText(/could not reach the server/)

  // It had been saved after all.
  answers[`GET ${DAILY}`] = () => Response.json(second)
  await click('Continue')
  await screen.findByText('What is the capital of Peru?')
})

test('an error on the same question keeps the keyboard on the page', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(first)
  answers[POST_ANSWER] = () => Promise.reject(new TypeError('offline'))
  open()
  await click('Spain')
  await click('Continue')
  const heading = await screen.findByRole('heading', { name: 'Question 1 of 2' })
  await vi.waitFor(() => expect(document.activeElement).toBe(heading))
})

test('when the session has ended, the page asks to log in again', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(first)
  answers[POST_ANSWER] = () => Response.json({ detail: 'Log in first.' }, { status: 401 })
  open()
  await screen.findByText('Whose flag is this?')
  answers[`GET ${DAILY}`] = () => Response.json(fresh)
  await click('Spain')

  await screen.findByText(/You were logged out/)
  const main = within(screen.getByRole('main'))
  expect(await main.findByRole('link', { name: 'Log in' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
})

test('a page left open offers the new daily', async () => {
  // Only the clock is pretended; the waiting in the test stays real.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-04T00:05:00Z') })
  answers[`GET ${DAILY}`] = () => Response.json(finished)
  answers[`GET ${DAILY}/leaderboard?day=2027-01-04`] = () =>
    Response.json({ day: '2027-01-04', players: 0, rows: [] })
  open()
  await screen.findByRole('button', { name: 'Go to the new daily' })
  answers[`GET ${DAILY}`] = () => Response.json({ ...fresh, day: '2027-01-04' })
  await click('Go to the new daily')
  await screen.findByRole('button', { name: 'Start' })
  await screen.findByText('Monday 4 January. Nobody has finished it yet.')
})

test('the result counts down, and the menu leads to the list', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-03T12:00:00Z') })
  answers[`GET ${DAILY}`] = () => Response.json(finished)
  open()
  await screen.findByRole('heading', { name: /^You got/ })
  // The time left until midnight UTC goes down.
  expect(screen.getByRole('timer').textContent).toBe('12:00:00')
  vi.setSystemTime(new Date('2027-01-03T13:30:00Z'))
  await vi.waitFor(
    () => expect(screen.getByRole('timer').textContent).toMatch(/^10:(30:00|29:5)/),
    { timeout: 2000 },
  )
  answers['GET /api/daily'] = () => Response.json([finished])
  fireEvent.click(screen.getByRole('link', { name: 'Daily' }))
  await screen.findByText('✓ 1 of 2 in 1:10')
})

test('the list shows every challenge and leads to it', async () => {
  open('/daily')
  await screen.findByText('Not played yet')
  expect(screen.getByText('Started: the clock is running')).toBeDefined()
  fireEvent.click(screen.getByRole('link', { name: 'Classic' }))
  await screen.findByRole('button', { name: 'Start' })
})

test('the list says how many are left, and keeps the done ones apart', async () => {
  const having = (...statuses: string[]) => {
    answers['GET /api/daily'] = () =>
      Response.json(statuses.map((status, i) => ({ ...fresh, slug: `n${i}`, name: `N${i}`, status })))
    cleanup()
    open('/daily')
  }
  const names = (section: string) =>
    within(screen.getByRole('heading', { name: section }).parentElement!)
      .getAllByRole('link')
      .map((link) => link.textContent)

  having('finished', 'not started', 'playing', 'stopped')
  const left = await screen.findByText('challenges left today')
  expect(left.closest('p')!.textContent).toBe('2challenges left todaySunday 3 January')
  expect(names('To do')).toEqual(['N1', 'N2'])
  expect(names('Done today')).toEqual(['N0', 'N3'])

  having('finished', 'stopped')
  await screen.findByText('All done for today')
  expect(screen.queryByRole('heading', { name: 'To do' })).toBeNull()

  answers['GET /api/me'] = () => Response.json(null)
  having('not started')
  await screen.findByText('challenge today')
  expect(names('Today’s challenges')).toEqual(['N0'])
})

test('older days are one click away', async () => {
  const days = [1, 2, 3, 4, 5, 6, 7].map((ago) => ({
    day: addDays('2027-01-03', -ago),
    score: 1,
    length: 2,
    seconds: 60,
  }))
  answers[`GET ${DAILY}/history`] = () => Response.json({ streak: 7, best_streak: 7, days })
  open()
  await screen.findByText('Saturday 2 January')
  expect(screen.queryByText('Sunday 27 December')).toBeNull()
  await click('Show older days')
  expect(screen.getByText('Sunday 27 December')).toBeDefined()
})

test('stopping asks first, and then there is no way back', async () => {
  answers[`GET ${DAILY}`] = () => Response.json(second)
  const stopped = { ...finished, status: 'stopped' }
  stopped.review = [finished.review[0], { ...finished.review[1], choice: null }]
  answers[`POST ${DAILY}/stop`] = () => Response.json(stopped)
  open()
  await click('Stop')
  await click('Keep playing')
  expect(sent.some(({ request }) => request.endsWith('/stop'))).toBe(false)
  expect(screen.getByText('What is the capital of Peru?')).toBeDefined()

  await click('Stop')
  await click('Stop for today')
  await screen.findByRole('heading', { name: 'You stopped with 1 right' })
  expect(sent.find(({ request }) => request.endsWith('/stop'))!.body).toEqual({
    day: '2027-01-03',
  })
  expect(screen.getByText('✗ Not answered')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
})

test('a place on the map is answered with its code', async () => {
  const onMap: DailyState = {
    ...first,
    slug: 'map',
    kinds: ['map'],
    question: {
      number: 1,
      kind: 'map',
      place: 'Spain',
      flag: null,
      shape: null,
      options: [],
      typed: false,
    },
  }
  answers['GET /api/daily/map'] = () => Response.json(onMap)
  answers['POST /api/daily/map/answers'] = reply(false, 'ES', onMap)
  open('/daily/map')
  await screen.findByText('Where is Spain? Click it on the map.')
  fireEvent.click(await screen.findByRole('button', { name: 'I don’t know' }))

  await screen.findByText('✗ Wrong. Spain is marked on the map.')
  expect(sent.at(-1)!.body).toEqual({ day: '2027-01-03', number: 1, choice: '' })
  expect(screen.queryByRole('button', { name: 'I don’t know' })).toBeNull()
})

test('a shape is answered by typing, and only once', async () => {
  const shape: DailyState = {
    ...first,
    slug: 'shape',
    kinds: ['shape'],
    length: 1,
    question: {
      number: 1,
      kind: 'shape',
      place: null,
      flag: null,
      shape: 'abc',
      options: [],
      typed: true,
    },
  }
  const done: DailyState = {
    ...shape,
    status: 'finished',
    score: 1,
    question: null,
    review: [
      { ...finished.review[0], kind: 'shape', choice: 'usa', answer: 'United States' },
    ],
  }
  answers['GET /api/daily/shape'] = () => Response.json(shape)
  answers['POST /api/daily/shape/answers'] = reply(true, 'United States', done)
  open('/daily/shape')
  const box = await screen.findByRole('textbox', { name: 'Which place has this shape?' })
  expect(document.activeElement).toBe(box)
  screen.getByRole('img', { name: 'Outline to identify' })

  await click('Answer') // an empty box is a slip
  fireEvent.change(box, { target: { value: ' usa ' } })
  await click('Answer')
  await click('Answer')
  await screen.findByText('✓ Right! United States.')
  const posted = sent.filter(({ request }) => request.endsWith('/answers'))
  expect(posted.map(({ body }) => body)).toEqual([
    { day: '2027-01-03', number: 1, choice: 'usa' },
  ])
})

test('without an account you see the leaderboard but cannot start', async () => {
  answers['GET /api/me'] = () => Response.json(null)
  open()
  await screen.findByText('The Ana (you)')
  expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
  const main = within(screen.getByRole('main'))
  expect(main.getByRole('link', { name: 'Log in' })).toBeDefined()
  expect(sent.some(({ request }) => request.endsWith('/history'))).toBe(false)

  await click('Yesterday')
  await screen.findByText('Saturday 2 January. Nobody has finished it yet.')
})

test('your days show the streak and what was not finished', async () => {
  open()
  await screen.findByText('1 day')
  expect(screen.getByText(/Your best: 4 days/)).toBeDefined()
  expect(screen.getByText('Not finished')).toBeDefined()
  expect(screen.getByText('1 of 3')).toBeDefined()
})

test('times and days', () => {
  expect([5, 65, 3725].map(formatTime)).toEqual(['0:05', '1:05', '1:02:05'])
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  expect(formatDay('2027-01-03')).toBe('Sunday 3 January')
})
