import { useEffect, useState } from 'react'
import { inLanguage, language } from './languages'

export type Place = {
  code: string
  name: string
  category: 'sovereign' | 'dependency' | 'unrecognised'
  region: string
  subregion: string
  capitals: string[]
  ask_capital: boolean
  flag: string
  ask_flag: boolean
  // The name of the file with its outline. Some tiny places have none.
  shape: string | null
  // Roughly how many people live there, and when they were counted.
  population: number | null
  population_year: number | null
  area: number | null // in square kilometres
  // Other answers to accept when the player types, such as "USA".
  name_shortcuts: string[]
  capital_shortcuts: string[]
}

type Result =
  | { status: 'loading'; slow: boolean }
  | { status: 'ready'; places: Place[] }
  | { status: 'failed' }

// The free backend sleeps when nobody uses it, and takes about a minute to wake.
const SLOW_AFTER = 3_000
const RETRY_EVERY = 3_000
const GIVE_UP_AFTER = 120_000

// Browsers keep the answer for an hour. Raise the number whenever the fields change,
// so a new version of the page never gets a saved answer in the old form.
const PLACES_URL = '/api/places?v=5'

/** Loads the places, trying again while the backend wakes up. */
export function usePlaces() {
  const [result, setResult] = useState<Result>({ status: 'loading', slow: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const startedAt = Date.now()
    let retryTimer: number | undefined
    const slowTimer = window.setTimeout(
      () => setResult({ status: 'loading', slow: true }),
      SLOW_AFTER,
    )

    async function load() {
      try {
        const response = await fetch(inLanguage(PLACES_URL), { signal: controller.signal })
        if (!response.ok) throw new Error(`The backend answered ${response.status}`)
        const places: Place[] = await response.json()
        // Each language has its own alphabetical order.
        const { compare } = new Intl.Collator(language().locale)
        places.sort((a, b) => compare(a.name, b.name))
        window.clearTimeout(slowTimer)
        setResult({ status: 'ready', places })
      } catch {
        if (controller.signal.aborted) return // the page was closed
        if (Date.now() - startedAt < GIVE_UP_AFTER) {
          retryTimer = window.setTimeout(load, RETRY_EVERY)
        } else {
          setResult({ status: 'failed' })
        }
      }
    }
    load()

    return () => {
      controller.abort()
      window.clearTimeout(slowTimer)
      window.clearTimeout(retryTimer)
    }
  }, [attempt])

  function tryAgain() {
    setResult({ status: 'loading', slow: false })
    setAttempt(attempt + 1)
  }

  return { result, tryAgain }
}
