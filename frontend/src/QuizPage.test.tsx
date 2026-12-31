import { StrictMode } from 'react'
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
  difficulty: 'medium',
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
let asleep: boolean
let rows: object[]

beforeEach(() => {
  localStorage.clear()
  asleep = false
  rows = []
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
    // Like the host does while it wakes the backend.
    if (asleep && path.endsWith('/finish')) return new Response('', { status: 503 })
    const answers: Record<string, () => unknown> = {
      '/api/me': () => account,
      '/api/places': () => PLACES,
      '/api/quizzes': () => list,
      '/api/quizzes/three': () => quiz,
      '/api/quizzes/three/leaderboard': () => ({ players: rows.length, rows }),
      '/api/quizzes/three/start': () => {
        started.push(url.split('?')[1])
        return { game: account ? 'run-1' : null }
      },
      '/api/quizzes/three/finish': () => {
        const sent = JSON.parse(String(options!.body))
        finished.push(sent)
        rows = [{ place: 1, name: 'Ana', score: 1, seconds: 5, you: true }]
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

// As in main.tsx: strict mode runs what a page does when it opens twice, to find mistakes.
const Reloaded = () => (
  <StrictMode>
    <MemoryRouter initialEntries={['/quizzes/three']}>
      <App />
    </MemoryRouter>
  </StrictMode>
)

async function open(button: string) {
  render(<Reloaded />)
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
  expect(finished).toEqual([
    { game: 'run-1', found: ['Peru', 'Niger', 'Nigeria'], seconds: 0 },
  ])
})

test('a quiz goes on after reloading the page, with its clock', async () => {
  account = ANA
  type(await open('Start'), 'peru')
  cleanup()
  const start = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(start + 20_000)
  render(<Reloaded />)
  expect(await screen.findByText('1/3')).toBeTruthy()
  expect(await screen.findByText('0:40')).toBeTruthy()
  type(screen.getByRole('textbox'), 'niger')
  type(screen.getByRole('textbox'), 'nigeria')
  await screen.findByText('Your best result so far!')
  expect(finished).toEqual([
    { game: 'run-1', found: ['Peru', 'Niger', 'Nigeria'], seconds: 20 },
  ])
  expect(started).toHaveLength(1)

  // It is over now, so there is nothing to go on with.
  cleanup()
  render(<Reloaded />)
  expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy()
  vi.restoreAllMocks()
})

test('the title can be seen while playing', async () => {
  await open('Start')
  const title = screen.getByRole('heading', { level: 1 })
  expect(title.textContent).toBeTruthy()
  expect(title.className).not.toContain('hidden-text')
})

test('a quiz whose time ran out with the page closed is still saved', async () => {
  account = ANA
  type(await open('Start'), 'peru')
  cleanup()
  const start = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(start + 3600_000)
  render(<Reloaded />)
  expect(await screen.findByRole('heading', { name: '1 of 3' })).toBeTruthy()
  await screen.findByText('Your best result so far!')
  expect(finished).toEqual([{ game: 'run-1', found: ['Peru'], seconds: 60 }])
  expect(await screen.findByText('Ana (you)')).toBeTruthy() // in the high scores
  vi.restoreAllMocks()
})

test('the game of one player is not shown to another one', async () => {
  account = ANA
  type(await open('Start'), 'peru')
  cleanup()
  account = null
  render(<Reloaded />)
  expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy()
})

test('the result waits for a server that was asleep, even after reloading', async () => {
  account = ANA
  asleep = true
  const box = await open('Start')
  for (const name of ['peru', 'niger', 'nigeria']) type(box, name)
  expect(await screen.findByText('Saving your result…')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Play again' })) // not yet
  expect(started).toHaveLength(1)
  cleanup()

  asleep = false
  render(<Reloaded />)
  expect(await screen.findByRole('heading', { name: '3 of 3' })).toBeTruthy()
  expect(await screen.findByText('Your best result so far!')).toBeTruthy()
  expect(finished).toHaveLength(1)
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
  expect(status()).toBe('No quiz fits.')
  type(box, '  ')
  expect(titles()).toHaveLength(3)
})

test('quizzes can be filtered by difficulty, also while searching', async () => {
  const titled = (title: string, difficulty: string) => ({ ...QUIZ, slug: title, title, difficulty })
  list = [titled('Asia', 'easy'), titled('Africa', 'extreme'), titled('America', 'extreme')]
  render(
    <MemoryRouter initialEntries={['/quizzes']}>
      <App />
    </MemoryRouter>,
  )
  const box = await screen.findByRole('searchbox', { name: 'Find a quiz by its name' })
  const levelBox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })
  const pick = (name: string) => fireEvent.click(levelBox(name))
  const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  expect(titles()).toHaveLength(3)
  expect(screen.getByText('Asia').closest('section')!.textContent).toContain('Difficulty: Easy')

  pick('Extreme')
  expect(titles()).toEqual(['Africa', 'America'])
  expect(screen.getByRole('status').textContent).toBe('2 quizzes found.')
  type(box, 'afr')
  expect(titles()).toEqual(['Africa'])
  type(box, '')

  // Several at once, until "Any" unticks them.
  pick('Easy')
  expect(titles()).toHaveLength(3)
  pick('Extreme')
  expect(titles()).toEqual(['Asia'])
  expect(levelBox('Any').checked).toBe(false)
  pick('Any')
  expect(titles()).toHaveLength(3)
  expect([levelBox('Any').checked, levelBox('Easy').checked]).toEqual([true, false])

  pick('Hard')
  expect(screen.getByRole('status').textContent).toBe('No quiz fits.')
  // Unticking the last one is the same as "Any".
  pick('Hard')
  expect(levelBox('Any').checked).toBe(true)
})
