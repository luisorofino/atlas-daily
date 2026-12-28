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
// A backend that works, for a visitor who isn't logged in.
const withPlaces = async (url: string) =>
  Response.json(url === '/api/me' ? null : places)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('scrollTo', vi.fn())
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
  fetchMock.mockImplementation(withPlaces)
  open('/countries')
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

test('a click on a country opens a tile with everything about it', async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  const spain = place('Spain', 'sovereign', 'Europe', ['Madrid'], {
    population: 48_807_137,
    area: 505_992,
    shape: 'abc123',
  })
  const kosovo = place('Kosovo', 'unrecognised', 'Europe', [], {
    population: null,
    population_year: null,
    area: 0.44,
    shape: null,
  })
  fetchMock.mockImplementation(async (url: string) =>
    Response.json(url === '/api/me' ? null : [spain, kosovo]),
  )
  open('/countries')
  await wait(0)
  const facts = () =>
    [...screen.getByRole('dialog').querySelectorAll('dl div')].map((row) =>
      [...row.children].map((part) => part.textContent).join(': '),
    )

  const shape = () => screen.getByRole('dialog').querySelector<HTMLElement>('.outline')

  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Spain/ }))
  expect(shape()!.style.maskImage).toContain('/shapes/abc123.svg')
  expect(facts()).toEqual([
    'Capital: Madrid',
    'Region: Europe',
    'Category: Country',
    'Population (2024): 48.8 million',
    'Size: 505,992 km²',
  ])
  expect(screen.getByRole('link', { name: 'See it on the map' }).getAttribute('href')).toBe(
    '/map?place=Spain',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()

  // What we don't know is left out.
  fireEvent.click(screen.getByRole('button', { name: /Kosovo/ }))
  expect(shape()).toBeNull()
  expect(facts()).toEqual([
    'Capital: None',
    'Region: Europe',
    'Category: Unrecognised or partly recognised',
    'Size: 0.44 km²',
  ])
})

test('says the server is waking up, and keeps trying until it answers', async () => {
  fetchMock.mockImplementation(async () => new Response(null, { status: 502 }))
  open('/countries')
  expect(screen.getByText('Loading…')).toBeDefined()

  await wait(10_000)
  expect(screen.getByText(/waking up/)).toBeDefined()

  fetchMock.mockImplementation(withPlaces)
  await wait(3_000)
  expect(screen.getByText('Spain')).toBeDefined()
})

test('gives up after two minutes and offers to try again', async () => {
  fetchMock.mockRejectedValue(new TypeError('no connection'))
  open('/countries')
  await wait(125_000)

  fetchMock.mockImplementation(withPlaces)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await wait(0)
  expect(screen.getByText('Spain')).toBeDefined()
})

test('the credits page names both sources', () => {
  open('/credits')

  expect(screen.getByRole('link', { name: 'mledoze/countries' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'flag-icons' })).toBeDefined()
})

test('the front page is the daily', async () => {
  // Nobody is logged in, and the list of challenges is still loading.
  fetchMock.mockImplementation(async (url: string) =>
    url === '/api/me' ? Response.json(null) : new Promise(() => {}),
  )
  open('/')
  await wait(0)
  const link = screen.getByRole('link', { name: 'Daily' })
  expect(link.getAttribute('aria-current')).toBe('page')
  expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/daily')
})

test('the navigation marks the current page', () => {
  fetchMock.mockReturnValue(new Promise(() => {}))
  open('/practice')

  const current = (name: string) =>
    screen.getByRole('link', { name }).getAttribute('aria-current')
  expect(current('Practice')).toBe('page')
  expect(current('Countries')).toBeNull()
})

test('a link opens the new page at its top, with its own title', async () => {
  fetchMock.mockImplementation(withPlaces)
  render(
    <MemoryRouter initialEntries={['/countries']}>
      <App />
    </MemoryRouter>,
  )
  await act(() => vi.advanceTimersByTimeAsync(0))
  expect(document.title).toBe('3 countries · Atlas Daily')
  // Nothing moves on the first page: the browser has just loaded it.
  expect(window.scrollTo).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('link', { name: 'Credits' }))
  await act(() => vi.advanceTimersByTimeAsync(0))
  expect(document.title).toBe('Credits · Atlas Daily')
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  expect(document.activeElement).toBe(screen.getByRole('main'))
})
