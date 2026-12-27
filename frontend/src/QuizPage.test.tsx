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
  codes: ['Niger', 'Nigeria', 'Peru'],
  recipe: { categories: [], regions: [], picked: null, words: null, cut: null, answer: 'name', clue: 'list' },
}
const ANA = { username: 'ana', display_name: 'Ana' }

let account: typeof ANA | null
let quiz: object
let finished: unknown[]

beforeEach(() => {
  account = null
  quiz = QUIZ
  finished = []
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    const path = url.split('?')[0]
    const answers: Record<string, () => unknown> = {
      '/api/me': () => account,
      '/api/places': () => PLACES,
      '/api/quizzes': () => [QUIZ],
      '/api/quizzes/three': () => quiz,
      '/api/quizzes/three/leaderboard': () => ({ players: 0, rows: [] }),
      '/api/quizzes/three/start': () => ({ game: 'run-1' }),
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

  type(box, 'niger') // may still become Nigeria
  expect(screen.getByText('1/3')).toBeTruthy()
  type(box, 'nigeria')
  expect(screen.getByText('2/3')).toBeTruthy()
  type(box, 'niger') // now it can't

  expect(await screen.findByText('Your best result so far!')).toBeTruthy()
  expect(finished).toEqual([{ game: 'run-1', found: ['Peru', 'Nigeria', 'Niger'] }])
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
})
