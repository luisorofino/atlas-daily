import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Practice from './Practice'
import { place } from './testPlaces'

const places = [
  place('Spain', 'sovereign', 'Europe', ['Madrid']),
  place('São Tomé and Príncipe', 'sovereign', 'Africa', ['São Tomé']),
  place('Kuwait', 'sovereign', 'Asia', ['Kuwait City'], { ask_capital: false }),
]

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', async () => Response.json(places))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function open() {
  render(<Practice />)
  await screen.findByRole('group', { name: 'What to practise' })
}

const box = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name })
const summary = () => screen.getByRole('status').textContent

test('a changed choice is still there after leaving the page', async () => {
  await open()
  expect(summary()).toBe('3 places, 5 questions')
  fireEvent.click(box(/Europe/))
  fireEvent.click(box('Capitals'))
  expect(summary()).toBe('2 places, 2 questions')

  cleanup()
  await open()
  expect(box(/Europe/).checked).toBe(false)
  expect(box('Capitals').checked).toBe(false)
  expect(summary()).toBe('2 places, 2 questions')
})

test('the filter ignores accents, and both ways of choosing are remembered', async () => {
  await open()
  fireEvent.click(box(/Europe/))
  fireEvent.click(screen.getByRole('radio', { name: 'Choose by hand' }))
  expect(summary()).toBe('Nothing to ask: choose at least one place.')

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sao' } })
  expect(screen.queryByRole('checkbox', { name: 'Spain' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Select all shown' }))
  expect(box('São Tomé and Príncipe').checked).toBe(true)
  expect(summary()).toBe('1 place, 2 questions')

  fireEvent.click(screen.getByRole('radio', { name: 'By region' }))
  expect(box(/Europe/).checked).toBe(false)
  fireEvent.click(screen.getByRole('radio', { name: 'Choose by hand' }))
  expect(box('São Tomé and Príncipe').checked).toBe(true)
})

test('without the countries, only the other places are asked', async () => {
  const more = [...places, place('Kosovo', 'unrecognised', 'Europe', ['Pristina'])]
  vi.stubGlobal('fetch', async () => Response.json(more))
  await open()
  fireEvent.click(box('Countries'))
  expect(summary()).toBe('Nothing to ask: tick which places to include.')
  fireEvent.click(box('Unrecognised or partly recognised'))
  expect(summary()).toBe('1 place, 2 questions')
})

test('asks 10, 20, all, or another number up to all there are', async () => {
  await open()
  const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })
  const number = () => screen.queryByRole<HTMLInputElement>('spinbutton')
  const saved = () => JSON.parse(localStorage.getItem('atlas-daily.practice.v1')!).howMany
  expect(radio('10').checked).toBe(true)
  expect(number()).toBeNull()
  fireEvent.click(radio('All'))
  expect(saved()).toBe('all')

  fireEvent.click(radio('Another number'))
  expect(number()!.value).toBe('5')
  fireEvent.change(number()!, { target: { value: '2' } })
  expect(saved()).toBe(2)
  fireEvent.change(number()!, { target: { value: '' } })
  expect(saved()).toBe(2)
  fireEvent.change(number()!, { target: { value: '99' } })
  fireEvent.blur(number()!)
  expect([number()!.value, saved()]).toEqual(['5', 5])

  fireEvent.click(radio('20'))
  expect([saved(), number()]).toEqual([20, null])
  fireEvent.click(box('Flags'))
  fireEvent.click(box('Capitals'))
  expect(radio('10').matches(':disabled')).toBe(true)
})

test('says how many picked places cannot be asked about', async () => {
  await open()
  fireEvent.click(screen.getByRole('radio', { name: 'Choose by hand' }))
  fireEvent.click(box('Spain'))
  fireEvent.click(box('Kuwait'))
  fireEvent.click(box('Flags'))
  expect(summary()).toBe('1 place, 1 question1 picked place with no question to ask.')

  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect(box('Spain').checked).toBe(false)

  fireEvent.click(box('Kuwait'))
  expect(summary()).toBe('Nothing to ask: 1 picked place with no question of this kind.')
})
