import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { place } from './testPlaces'

const country = (code: string, name: string, extra = {}) =>
  place(name, 'sovereign', 'Europe', [], { code, ...extra })

let places: ReturnType<typeof place>[]

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('/map/')) {
      const empty = { type: 'GeometryCollection', geometries: [] }
      const world = { type: 'Topology', arcs: [], objects: { places: empty, markers: empty } }
      return new Response(JSON.stringify(world))
    }
    return new Response(JSON.stringify(url.startsWith('/api/places') ? places : null))
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function start(game: string, option = '') {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  render(
    <MemoryRouter initialEntries={[`/games/${game}`]}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: 'Start' })
  if (option) fireEvent.click(screen.getByRole('radio', { name: option }))
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  await waitFor(() => expect(screen.queryByText('Loading the map…')).toBeNull())
}

const box = () => screen.getByRole('textbox')
const type = (text: string) => fireEvent.change(box(), { target: { value: text } })
function enter(text: string) {
  type(text)
  fireEvent.submit(box())
}
const says = (text: string | RegExp) => expect(screen.getByRole('status').textContent).toMatch(text)

test('the games are listed, with the best streak of each way to play them', async () => {
  // "route" was saved before there was a choice, with the map.
  localStorage.setItem('atlas-daily.streaks', '{"biggerarea": 4, "route": 3, "routenoMap": 2}')
  render(
    <MemoryRouter initialEntries={['/games']}>
      <App />
    </MemoryRouter>,
  )
  const titles = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  expect(titles()).toEqual(['Bigger or smaller?', 'Neighbours', 'Route'])
  expect(screen.getAllByText(/Best streak:/).map((one) => one.textContent)).toEqual([
    'Best streak: Land 4',
    'Best streak: With the map 3 · Without the map 2',
  ])

  const box = screen.getByRole('searchbox', { name: 'Find a game by its name' })
  fireEvent.change(box, { target: { value: 'OR SMALL' } })
  expect(titles()).toEqual(['Bigger or smaller?'])
  says('1 game found.')
  fireEvent.change(box, { target: { value: 'chess' } })
  expect(titles()).toEqual([])
  says('No game has that in its name.')
})

test('bigger or smaller goes on until you miss, and keeps the best streak', async () => {
  places = [
    country('ES', 'Spain', { population: 48_000_000 }),
    country('PT', 'Portugal', { population: 10_000_000 }),
  ]
  await start('bigger')
  const focused = () => document.activeElement!.textContent
  expect(focused()).toMatch(/^Which/)
  expect(screen.queryByText('48 million')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Spain/ }))
  says('Right!')
  expect(screen.getByText('48 million')).toBeTruthy()
  // A second click on the same question does nothing.
  fireEvent.click(screen.getByRole('button', { name: /Portugal/ }))
  expect(screen.getByText('Streak 1')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  fireEvent.click(screen.getByRole('button', { name: /Portugal/ }))
  says('Your streak ends at 1')
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
  expect(screen.getByText('Streak 0')).toBeTruthy()
  expect(screen.getByText('Best streak 1')).toBeTruthy()
  expect(localStorage.getItem('atlas-daily.streaks')).toBe('{"biggerboth":1}')

  expect(focused()).toMatch(/^Which/)
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(focused()).toBe('Start')
})

const EUROPE = () => [
  country('AD', 'Andorra'),
  country('ES', 'Spain'),
  country('FR', 'France'),
  country('PT', 'Portugal'),
  country('DE', 'Germany'),
  country('NE', 'Niger'),
  country('NG', 'Nigeria'),
  place('Gibraltar', 'dependency', 'Europe', [], { code: 'GI' }),
]

test('neighbours: every one has to be named, and a misspelling is no mistake', async () => {
  places = EUROPE()
  await start('neighbours') // Andorra
  enter('Spian')
  says('We don’t know any place')
  enter('gibraltar')
  says('only those count')
  enter('Andorra')
  says('the country itself')
  enter('Germany')
  says('2 mistakes left')
  enter('germany')
  says('already')
  type('spain')
  says('✓ Spain')
  expect(screen.getByText('1/2')).toBeTruthy()
  type('france')
  says(/Right! Its neighbours: France, Spain/)
  expect(screen.queryByRole('textbox')).toBeNull()
})

test('neighbours: the third wrong country loses', async () => {
  places = EUROPE()
  await start('neighbours')
  for (const wrong of ['Portugal', 'Germany', 'Niger']) enter(wrong)
  says('You missed: France, Spain')
})

test('neighbours: Enter after the last answer doesn’t skip the result', async () => {
  places = EUROPE()
  await start('neighbours')
  type('spain')
  vi.useFakeTimers()
  type('france')
  const next = screen.getByRole('button', { name: 'Next' })
  expect(document.activeElement).not.toBe(next)
  act(() => void vi.advanceTimersByTime(700))
  expect(document.activeElement).toBe(next)
})

test('route: any order works, and a detour uses a try', async () => {
  places = EUROPE()
  await start('route') // Germany and Portugal are the only two far enough apart
  says('')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Germany → Portugal')
  expect(screen.getByText('5 tries left')).toBeTruthy()
  enter('Niger')
  says('Niger isn’t on a shortest way')
  enter('France')
  says('France is on a shortest way')
  enter('Portugal')
  says('already')
  expect(screen.getByText('3 tries left')).toBeTruthy()
  enter('Spain')
  says('You named 3, and 2 were enough. A shortest way: Germany → France → Spain → Portugal.')
})

test('route: without tries left, the way is shown', async () => {
  places = [...EUROPE(), country('JP', 'Japan'), country('IS', 'Iceland')]
  await start('route')
  for (const name of ['Niger', 'Nigeria', 'Japan', 'Iceland']) enter(name)
  expect(screen.getByText('1 try left')).toBeTruthy()
  enter('Andorra')
  says('Not this time. A shortest way: Germany → France')
})

test('without the map, it only appears at the end, and has its own best streak', async () => {
  places = EUROPE()
  await start('neighbours', 'Without the map')
  const map = () => screen.queryByRole('application')
  expect(map()).toBeNull()
  enter('Germany')
  type('spain')
  const named = screen.getByRole('list', { name: 'Named so far' })
  expect(named.textContent).toBe('✓ Spain✗ Germany')
  type('france')
  expect(await screen.findByRole('application')).toBeTruthy()
  expect(localStorage.getItem('atlas-daily.streaks')).toBe('{"neighboursnoMap":1}')
})

test('route: without the map, the detours are listed too', async () => {
  places = EUROPE()
  await start('route', 'Without the map')
  enter('Niger')
  enter('France')
  expect(screen.queryByRole('application')).toBeNull()
  expect(screen.getByRole('list', { name: 'Named so far' }).textContent).toBe('✓ France✗ Niger')
})
