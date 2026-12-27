import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { place } from './testPlaces'

const places = [
  place('Spain', 'sovereign', 'Europe', ['Madrid']),
  place('Bolivia', 'sovereign', 'Americas', ['Sucre', 'La Paz']),
  place('Malta', 'sovereign', 'Europe', ['Valletta']),
  place('Aruba', 'dependency', 'Americas', ['Oranjestad']),
  place('Kosovo', 'unrecognised', 'Europe', ['Pristina']),
]

const fetchMock = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('groups the countries by region, and the rest by category', async () => {
  fetchMock.mockResolvedValue(Response.json(places))
  open('/')
  await wait(0)

  const headings = screen.getAllByRole('heading').map((h) => h.textContent)
  expect(headings).toEqual([
    '3 countries',
    'Americas 1',
    'Europe 2',
    'Dependencies 1',
    'Unrecognised or partly recognised 1',
  ])
  expect(screen.getByText('Sucre, La Paz')).toBeDefined()
  const spain = screen.getByText('Spain')
  expect(spain.querySelector('img')?.getAttribute('src')).toBe('/flags/spain.svg')
})

test('says the server is waking up, and keeps trying until it answers', async () => {
  fetchMock.mockImplementation(async () => new Response(null, { status: 502 }))
  open('/')
  expect(screen.getByText('Loading…')).toBeDefined()

  await wait(10_000)
  expect(screen.getByText(/waking up/)).toBeDefined()

  fetchMock.mockImplementation(async () => Response.json(places))
  await wait(3_000)
  expect(screen.getByText('Spain')).toBeDefined()
})

test('gives up after two minutes and offers to try again', async () => {
  fetchMock.mockRejectedValue(new TypeError('no connection'))
  open('/')
  await wait(125_000)

  fetchMock.mockImplementation(async () => Response.json(places))
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await wait(0)
  expect(screen.getByText('Spain')).toBeDefined()
})

test('the credits page names both sources', () => {
  open('/credits')

  expect(screen.getByRole('link', { name: 'mledoze/countries' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'flag-icons' })).toBeDefined()
})

test('the navigation marks the current page', () => {
  fetchMock.mockReturnValue(new Promise(() => {}))
  open('/practice')

  const current = (name: string) =>
    screen.getByRole('link', { name }).getAttribute('aria-current')
  expect(current('Practice')).toBe('page')
  expect(current('Countries')).toBeNull()
})
