import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Practice from './Practice'
import { place } from './testPlaces'

// The real map needs a browser that can measure things. This one has a button for each
// place that can be clicked.
vi.mock('./WorldMap', () => ({
  default: ({ marks, onPick }: { marks: object; onPick: (code: string) => void }) => (
    <div>
      {places.map(({ code }) => (
        <button key={code} onClick={() => onPick(code)}>{`Map ${code}`}</button>
      ))}
      <output data-testid="marks">{JSON.stringify(marks)}</output>
    </div>
  ),
}))

const places = [
  place('Spain', 'sovereign', 'Europe', ['Madrid']),
  place('Malta', 'sovereign', 'Europe', ['Valletta']),
  place('Peru', 'sovereign', 'Americas', ['Lima']),
  place('Chile', 'sovereign', 'Americas', ['Santiago']),
]

beforeEach(() => {
  localStorage.clear()
  // Flags only, two places picked: a round of two questions.
  localStorage.setItem(
    'atlas-daily.practice.v1',
    JSON.stringify({ capitals: false, mode: 'hand', picked: ['Spain', 'Peru'] }),
  )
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

const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const heading = () => screen.getByRole('heading', { level: 2 })

/** The name of the country whose flag is showing. */
function shown() {
  const flag = screen.getByRole('img', { name: 'Flag to identify' })
  const file = flag.getAttribute('src')!
  return places.find((p) => file === `/flags/${p.flag}.svg`)!.name
}

/** Any offered country other than the right one. */
const wrongOne = () =>
  places.map((p) => p.name).find((name) => name !== shown())!

test('a round with one right and one wrong answer, then the mistake again', async () => {
  await open()
  click('Start')
  expect(heading().textContent).toBe('Question 1 of 2')
  expect(document.activeElement).toBe(heading())

  click(shown())
  expect(screen.getByRole('status').textContent).toBe('✓ Right!')
  click('Next')
  expect(document.activeElement).toBe(heading())
  expect(screen.getByText('Score 1')).toBeDefined()

  const missed = shown()
  click(wrongOne())
  expect(screen.getByRole('status').textContent).toBe(
    `✗ Wrong. The answer is ${missed}.`,
  )
  expect(button(`${missed}, right answer`)).toBeDefined()
  expect(button(/your wrong answer/)).toBeDefined()

  click('See result')
  expect(heading().textContent).toBe('You got 1 of 2')
  expect(document.activeElement).toBe(heading())
  expect(screen.getByRole('listitem').textContent).toContain(`This flag: ${missed}`)

  click('Practise the mistakes')
  expect(heading().textContent).toBe('Question 1 of 1')
  expect(shown()).toBe(missed)
  click(missed)
  click('See result')
  expect(screen.queryByRole('button', { name: 'Practise the mistakes' })).toBeNull()

  // Play again goes back to the whole choice, not just the mistakes.
  click('Play again')
  expect(heading().textContent).toBe('Question 1 of 2')
})

test('an answer cannot be changed', async () => {
  await open()
  click('Start')
  const right = shown()
  click(wrongOne())
  click(new RegExp(`^${right}`))

  expect(screen.getByRole('status').textContent).toContain('Wrong')
  expect(screen.getByText('Score 0')).toBeDefined()
})

test('stopping returns to the setup with the choice kept', async () => {
  await open()
  fireEvent.click(screen.getByRole('radio', { name: '20' }))
  click('Start')
  click('Stop')

  expect(screen.getByRole<HTMLInputElement>('radio', { name: '20' }).checked).toBe(true)
  expect(document.activeElement).toBe(button('Start'))
})

test('mentions the other capitals after answering', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json([place('Spain', 'sovereign', 'Europe', ['Sucre', 'La Paz'])]),
  )
  localStorage.setItem('atlas-daily.practice.v1', JSON.stringify({ flags: false }))
  await open()
  click('Start')
  click('Sucre')
  expect(screen.getByRole('status').textContent).toBe(
    '✓ Right! Also a capital: La Paz.',
  )
})

test('Start is off when there is nothing to ask', async () => {
  await open()
  expect(button('Start').disabled).toBe(false)
  click('Clear')
  expect(button('Start').disabled).toBe(true)
})

/** Types an answer and sends it, as Enter does. */
function type(text: string) {
  const box = screen.getByRole<HTMLInputElement>('textbox')
  fireEvent.change(box, { target: { value: text } })
  fireEvent.submit(box.form!)
}

test('typing the answers', async () => {
  await open()
  fireEvent.click(screen.getByRole('radio', { name: /Type the answer/ }))
  click('Start')
  expect(document.activeElement).toBe(screen.getByRole('textbox'))
  expect(screen.queryByRole('button', { name: 'Peru' })).toBeNull() // no options

  type('  ') // nothing typed is not an answer
  expect(screen.getByRole('status').textContent).toBe('')
  const first = shown()
  type(first.toUpperCase())
  expect(screen.getByRole('status').textContent).toBe(`✓ Right! ${first}.`)
  type('Malta') // too late to change it
  expect(screen.getByText('Score 1')).toBeDefined()

  click('Next')
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
  expect(document.activeElement).toBe(screen.getByRole('textbox'))
  click('I don’t know')
  expect(screen.getByRole('status').textContent).toContain('✗ Wrong. The answer is')
  click('See result')
  expect(heading().textContent).toBe('You got 1 of 2')
  expect(screen.getByRole('listitem').textContent).toContain('You didn’t know')

  click('Practise the mistakes')
  expect(screen.getByRole('textbox')).toBeDefined() // still typing
})

test('finding places on the map', async () => {
  const layer = { type: 'GeometryCollection', geometries: [] }
  const world = { type: 'Topology', arcs: [], objects: { places: layer, markers: layer } }
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json(url.includes('/map/') ? world : places),
  )
  await open()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Flags' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Places on the map' }))
  // Typing is for names; on the map you always click.
  fireEvent.click(screen.getByRole('radio', { name: /Type the answer/ }))
  click('Start')
  const wanted = () => screen.getByText(/^Where is/).textContent!.match(/is (\w+)/)![1]

  await screen.findByRole('button', { name: 'Map Malta' })
  expect(document.activeElement).toBe(heading())
  const first = wanted()
  click('Map Malta')
  click(`Map ${first}`) // too late to change it
  expect(screen.getByText(/✗ Wrong/).textContent).toBe(
    `✗ Wrong. You picked Malta. ${first} is marked on the map.`,
  )
  expect(JSON.parse(screen.getByTestId('marks').textContent!)).toEqual({
    Malta: 'wrong',
    [first]: 'right',
  })

  click('Next')
  click(`Map ${wanted()}`)
  expect(screen.getByText('✓ Right!')).toBeDefined()
  click('See result')
  expect(heading().textContent).toBe('You got 1 of 2')
  expect(screen.getByRole('listitem').textContent).toContain(`On the map: ${first}`)
})
