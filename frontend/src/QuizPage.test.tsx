import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { place } from './testPlaces'

const PLACES = [
  place('Niger', 'sovereign', 'Africa', ['Niamey']),
  place('Nigeria', 'sovereign', 'Africa', ['Abuja']),
  place('Peru', 'sovereign', 'Americas', ['Lima']),
]
const QUIZ = {
  slug: 'three',
  title: 'Three countries',
  language: 'en',
  seconds: 60,
  answers: 3,
  answer: 'name',
  clue: 'list',
  author: null,
  is_public: true,
  mine: false,
  can_delete: false,
  best: null,
  last_played: null,
  plays: 0,
  codes: ['Niger', 'Nigeria', 'Peru'],
  recipe: { categories: [], regions: [], picked: null, words: null, cut: null, answer: 'name', clue: 'list' },
}
const ANA = { username: 'ana', display_name: 'Ana' }

let account: typeof ANA | null
let quiz: object
let finished: unknown[]
let started: string[]
let list: object[]

beforeEach(() => {
  account = null
  quiz = QUIZ
  finished = []
  started = []
  list = [QUIZ]
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    const path = url.split('?')[0]
    const answers: Record<string, () => unknown> = {
      '/api/me': () => account,
      '/api/places': () => PLACES,
      '/api/quizzes': () => list,
      '/api/quizzes/three': () => quiz,
      '/api/quizzes/three/leaderboard': () => ({ players: 0, rows: [] }),
      '/api/quizzes/three/start': () => {
        started.push(url.split('?')[1])
        return { game: account ? 'run-1' : null }
      },
      '/api/quizzes/three/finish': () => {
        const sent = JSON.parse(String(options!.body))
        finished.push(sent)
        const best = { found: sent.found.length, seconds: 5 }
        return { counted: true, ...best, record: true, best }
      },
    }
    return new Response(JSON.stringify(answers[path]()), { status: 200 })
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(button: string) {
  render(
    <MemoryRouter initialEntries={['/quizzes/three']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.click(await screen.findByRole('button', { name: button }))
  return screen.findByRole('textbox')
}

const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } })

test('answers count as soon as they are complete, and finding all of them ends it', async () => {
  account = ANA
  const box = await open('Start')
  type(box, 'per')
  expect(screen.getByText('0/3')).toBeTruthy()
  type(box, 'PERÚ')
  expect(screen.getByText('1/3')).toBeTruthy()
  expect((box as HTMLInputElement).value).toBe('')

  type(box, 'niger') // at once, although it is also the start of Nigeria
  expect(screen.getByText('2/3')).toBeTruthy()
  expect((box as HTMLInputElement).value).toBe('')
  type(box, 'ia') // still typing "Nigeria"

  expect(await screen.findByText('Your best result so far!')).toBeTruthy()
  expect(finished).toEqual([{ game: 'run-1', found: ['Peru', 'Niger', 'Nigeria'] }])
})

test('Enter takes a short answer at once, and explains the wrong ones', async () => {
  const box = await open('Start')
  const enter = () => fireEvent.submit(box.closest('form')!)
  type(box, 'niger')
  enter()
  expect(screen.getByText('1/3')).toBeTruthy()
  type(box, 'niger')
  enter()
  expect(screen.getByText('You already have that one.')).toBeTruthy()
  type(box, 'france')
  enter()
  expect(screen.getByText('That isn’t one of the answers.')).toBeTruthy()
})

test('when the time is up it ends, and without an account nothing is sent', async () => {
  const box = await open('Start')
  type(box, 'peru')
  const start = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(start + 61_000)
  expect(await screen.findByRole('heading', { name: '1 of 3' })).toBeTruthy()
  expect(screen.getByText('In 1:00.')).toBeTruthy()
  expect(finished).toEqual([])
  expect(started).toEqual(['timed=true']) // only to count it as played
  vi.restoreAllMocks()
})

test('without a clock it never counts, and giving up asks first', async () => {
  account = ANA
  const box = await open('Play without a clock')
  type(box, 'peru')
  fireEvent.click(screen.getByRole('button', { name: 'Give up' }))
  expect(screen.getByRole('heading', { name: 'End the quiz?' })).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: 'Give up' }).at(-1)!)
  expect(await screen.findByRole('heading', { name: '1 of 3' })).toBeTruthy()
  expect(finished).toEqual([])

  // What was missed is apart, and first.
  const lists = screen.getAllByRole('heading', { name: /^You (missed|got)/ })
  expect(lists.map((one) => one.textContent)).toEqual(['You missed 2', 'You got 1'])
  const missed = lists[0].closest('section')!.textContent
  expect(missed).toMatch(/Niger.*Nigeria/)
  expect(missed).not.toMatch(/Peru/)
})

test('one at a time: only the one on the screen counts, and you can skip it', async () => {
  quiz = { ...QUIZ, clue: 'capital', recipe: { ...QUIZ.recipe, clue: 'capital' } }
  const box = await open('Start')
  const capitals: Record<string, string> = { Niamey: 'Niger', Abuja: 'Nigeria', Lima: 'Peru' }
  const shown = () => document.querySelector('#prompt')!.textContent!

  const first = shown()
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
  expect(shown()).not.toBe(first)
  type(box, capitals[first]) // not on the screen now
  expect(screen.getByText('0/3')).toBeTruthy()
  for (let n = 0; n < 3; n++) type(box, capitals[shown()])
  expect(await screen.findByRole('heading', { name: '3 of 3' })).toBeTruthy()
})

test('the list shows ours, and links to each quiz', async () => {
  render(
    <MemoryRouter initialEntries={['/quizzes']}>
      <App />
    </MemoryRouter>,
  )
  const link = await screen.findByRole('link', { name: 'Three countries' })
  expect(link.getAttribute('href')).toBe('/quizzes/three')
  expect(screen.getByText('Name the places. 3 answers in 1:00.')).toBeTruthy()
  // Nobody has played anything yet.
  expect(screen.queryByRole('heading', { name: 'Most played' })).toBeNull()
})

test('the clock can be dropped halfway, and then it does not count', async () => {
  account = ANA
  const box = await open('Start')
  type(box, 'peru')
  fireEvent.click(screen.getByRole('button', { name: 'Drop the clock' }))
  expect(screen.getByRole('heading', { name: 'Go on without a clock?' })).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toBe('1:00') // it still counts down
  fireEvent.click(screen.getAllByRole('button', { name: 'Drop the clock' }).at(-1)!)
  expect(screen.queryByRole('button', { name: 'Drop the clock' })).toBeNull()
  expect(document.activeElement).toBe(box)

  const start = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(start + 90_000) // more than there was
  expect(await screen.findByText('1:30')).toBeTruthy()
  expect(screen.getByText('1/3')).toBeTruthy()
  type(box, 'nigeria')
  type(box, 'niger')
  expect(await screen.findByRole('heading', { name: '3 of 3' })).toBeTruthy()
  expect(screen.getByText('In 1:30.')).toBeTruthy()
  expect(finished).toEqual([])
  vi.restoreAllMocks()
})

test('a blind quiz only shows how many you have', async () => {
  quiz = { ...QUIZ, clue: 'none', recipe: { ...QUIZ.recipe, clue: 'none' } }
  const box = await open('Start')
  type(box, 'peru')
  expect(screen.getByText('1/3')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('✓ Right')
  expect(document.body.textContent).not.toMatch(/Peru|Niger/)

  type(box, 'peru')
  fireEvent.submit(box.closest('form')!)
  expect(screen.getByRole('status').textContent).toBe('You already have that one.')
  expect(screen.getByText('1/3')).toBeTruthy()

  type(box, 'nigeria')
  type(box, 'niger')
  await screen.findByRole('heading', { name: '3 of 3' })
  expect(screen.getByText('Peru')).toBeTruthy()
})

test('the short lists show what you played last, and what everybody plays most', async () => {
  const other = (slug: string, changes: object) => ({ ...QUIZ, slug, title: slug, ...changes })
  list = [
    other('never', {}),
    other('old', { plays: 9, last_played: '2026-12-01T10:00:00Z' }),
    other('new', { plays: 1, last_played: '2026-12-27T10:00:00Z', best: { found: 2, seconds: 9 } }),
    other('secret', { plays: 50, is_public: false, mine: true, author: 'Ana' }),
    other('a', { plays: 3 }),
    other('b', { plays: 4 }),
  ]
  render(
    <MemoryRouter initialEntries={['/quizzes']}>
      <App />
    </MemoryRouter>,
  )
  const heading = await screen.findByRole('heading', { name: 'Recently played' })
  const shown = (title: HTMLElement) =>
    [...title.parentElement!.querySelectorAll('li')].map((item) => item.textContent)
  expect(shown(heading)).toEqual(['new2 of 3', 'old'])
  expect(shown(screen.getByRole('heading', { name: 'Most played' }))).toEqual([
    'oldPlayed 9 times',
    'bPlayed 4 times',
    'aPlayed 3 times',
  ])
})

test('quizzes can be found by any part of their name', async () => {
  const titled = (title: string, changes = {}) => ({ ...QUIZ, slug: title, title, ...changes })
  list = [
    titled('This is a test'),
    titled('Países de África', { author: 'Ana', mine: true }),
    titled('Islands'),
  ]
  render(
    <MemoryRouter initialEntries={['/quizzes']}>
      <App />
    </MemoryRouter>,
  )
  const box = await screen.findByRole('searchbox', { name: 'Find a quiz by its name' })
  const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  const status = () => screen.getByRole('status').textContent
  expect(titles()).toHaveLength(3)
  expect(status()).toBe('')

  type(box, 'IS  A')
  expect(titles()).toEqual(['This is a test'])
  expect(status()).toBe('1 quiz found.')
  type(box, 'paises de afr')
  expect(titles()).toEqual(['Países de África'])
  type(box, 'nothing like it')
  expect(titles()).toEqual([])
  expect(status()).toBe('No quiz has that in its name.')
  type(box, '  ')
  expect(titles()).toHaveLength(3)
})
