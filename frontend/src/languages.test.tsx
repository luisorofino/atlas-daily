import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { formatDay } from './daily'
import { firstLanguage, LANGUAGES, setCurrentLanguage } from './languages'
import { Feedback } from './RoundParts'
import { place } from './testPlaces'
import { isSameName, judge } from './typed'

const names = {
  en: ['Germany', 'Ivory Coast', 'Åland Islands'],
  es: ['Alemania', 'Costa de Marfil', 'Islas Åland'],
}
const asked: string[] = []

beforeEach(() => {
  localStorage.clear()
  asked.length = 0
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    if (url.startsWith('/api/me')) return Response.json(null)
    const list = names[url.includes('lang=es') ? 'es' : 'en']
    return Response.json(list.map((name) => place(name, 'sovereign', 'Europe', [])))
  })
})

afterEach(() => {
  cleanup()
  setCurrentLanguage('en')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const open = () =>
  render(
    <MemoryRouter initialEntries={['/countries']}>
      <App />
    </MemoryRouter>,
  )

test('choosing a language changes the page and what is asked to the backend', async () => {
  open()
  await screen.findByRole('heading', { name: '3 countries' })

  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'es' } })
  await screen.findByRole('heading', { name: '3 países' })
  screen.getByText('Alemania')
  screen.getByRole('link', { name: 'Práctica' })
  expect(screen.queryByText('Germany')).toBeNull()
  expect(document.documentElement.lang).toBe('es')
  expect(asked).toContain('/api/places?v=5&lang=es')

  // It is still there on the next visit.
  cleanup()
  open()
  await screen.findByRole('heading', { name: '3 países' })
  expect(screen.getByLabelText<HTMLSelectElement>('Idioma').value).toBe('es')
})

test.each([
  [['es-MX', 'en'], null, 'es'],
  [['fr', 'es'], null, 'es'],
  [['fr'], null, 'en'],
  [['es'], 'en', 'en'],
  [['es'], 'gone', 'es'],
])('a browser in %j that saved %j starts in %s', (languages, saved, expected) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
  if (saved) localStorage.setItem('atlas-daily.language', saved)
  expect(firstLanguage()).toBe(expected)
})

test('dates are written as in the language', () => {
  expect(formatDay('2027-01-03')).toBe('Sunday 3 January')
  setCurrentLanguage('es')
  expect(formatDay('2027-01-03')).toBe('Domingo 3 de enero')
})

test.each([
  ['la habana', 'La Habana'],
  ['lahabana', 'La Habana'],
  ['habana', 'La Habana'],
  ['salvador', 'El Salvador'],
  ['las bahamas', 'Bahamas'],
  ['la samoa americana', 'Samoa Americana'],
  ['losestadosunidos', 'Estados Unidos'],
  ['trinidad & tobago', 'Trinidad y Tobago'],
  ['laos', 'Laos'],
])('in Spanish, "%s" is "%s"', (typed, proper) => {
  setCurrentLanguage('es')
  expect(isSameName(typed, proper)).toBe(true)
})

test('in Spanish, an article is not part of any name', () => {
  setCurrentLanguage('es')
  expect(isSameName('os', 'Laos')).toBe(false)
  expect(isSameName('la', 'Laos')).toBe(false)
  const laos = place('Laos', 'sovereign', 'Asia', ['Vientián'])
  expect(judge({ kind: 'flag', place: laos }, 'os', [laos]).right).toBe(false)
})

// TypeScript checks the other texts, but these two can have any key.
test.each(Object.entries(LANGUAGES))('%s has every region and kind', (_, { texts }) => {
  const english = LANGUAGES.en.texts
  expect(Object.keys(texts.regions)).toEqual(Object.keys(english.regions))
  expect(Object.keys(texts.kinds)).toEqual(Object.keys(english.kinds))
})

test('a name that ends in a full stop does not get another one', () => {
  const next = { current: null }
  const text = LANGUAGES.en.texts.round.wrong('Washington, D.C.')
  render(<Feedback right={false} text={text} button="Next" next={next} onNext={() => {}} />)
  expect(screen.getByRole('status').textContent).toMatch(/Washington, D\.C\.$/)
})

test('Spanish sentences have the right articles', () => {
  const { kinds, round } = LANGUAGES.es.texts
  expect(kinds.capital.ask('Reino Unido')).toBe('¿Cuál es la capital del Reino Unido?')
  expect(kinds.capital.ask('El Salvador')).toBe('¿Cuál es la capital de El Salvador?')
  expect(kinds.capital.ask('Perú')).toBe('¿Cuál es la capital de Perú?')
  expect(kinds.map.ask('Países Bajos')).toMatch('¿Dónde están los Países Bajos?')
  expect(kinds.map.ask('República Dominicana')).toMatch('está la República Dominicana?')
  expect(round.wrongOnMap('Islas Cook', 'Tonga')).toBe(
    '✗ Incorrecto. Has elegido Tonga. El mapa muestra dónde están las Islas Cook.',
  )
})
