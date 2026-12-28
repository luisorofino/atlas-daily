import { useEffect, useState } from 'react'
import { send } from './account'
import { language } from './languages'

// What the backend sends. The same names are in backend/app/daily.py.
export type DailyQuestion = {
  number: number
  kind: string
  place: string | null
  flag: string | null
  shape: string | null
  options: string[]
  typed: boolean // whether the player types the answer
}

export type Reviewed = {
  number: number
  kind: string
  place: string
  flag: string
  shape: string | null
  choice: string | null // null if it wasn't answered
  answer: string
  right: boolean
}

/** A challenge, and how the player is doing in it today. */
export type Summary = {
  slug: string
  name: string
  description: string
  kinds: string[] // of questions
  length: number
  day: string // such as "2027-01-03", in UTC
  status: 'not started' | 'playing' | 'finished' | 'stopped'
  score: number
  seconds: number
}

export type DailyState = Summary & {
  question: DailyQuestion | null
  review: Reviewed[]
}

export type Answered = { right: boolean; answer: string; daily: DailyState }

export type Ranking = {
  day: string
  players: number
  rows: {
    place: number
    // The address of their profile. Nothing for visitors, who can't open it.
    player?: number | null
    name: string
    score: number
    seconds: number
    you: boolean
  }[]
}

export type PastDays = {
  streak: number
  best_streak: number
  days: { day: string; score: number; length: number; seconds: number | null }[]
}

type Loaded<T> = { path: string; data?: T; error?: string }

/** Loads something from the backend. Gives nothing until the answer arrives. */
export function useGet<T>(path: string) {
  const [loaded, setLoaded] = useState<Loaded<T>>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let closed = false
    send<T>('GET', path).then(
      (data) => !closed && setLoaded({ path, data }),
      (error: Error) => !closed && setLoaded({ path, error: error.message }),
    )
    return () => {
      closed = true
    }
  }, [path, attempt])

  // An answer to an earlier question, such as another day, is not for this one.
  const { data, error } = loaded?.path === path ? loaded : {}
  function reload() {
    setLoaded(undefined)
    setAttempt((n) => n + 1)
  }
  return { data, error, reload }
}

/** 65 seconds is "1:05". */
export function formatTime(seconds: number): string {
  const two = (n: number) => String(n).padStart(2, '0')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}:${two(seconds % 60)}`
  return `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`
}

const midnight = (day: string) => new Date(`${day}T00:00:00Z`)

/** The day that many days later, or earlier with a negative number. */
export function addDays(day: string, days: number): string {
  const date = midnight(day)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** "2027-01-03" is "Sunday 3 January", or "Domingo 3 de enero". */
export function formatDay(day: string): string {
  const parts = { weekday: 'long', day: 'numeric', month: 'long' } as const
  // Without the time zone, the west of the world would see the day before.
  const text = midnight(day)
    .toLocaleDateString(language().locale, { ...parts, timeZone: 'UTC' })
    .replace(',', '')
  return text[0].toUpperCase() + text.slice(1)
}

/** How long until the next daily starts, going down. 0 once it has. */
export function useSecondsLeft(day: string): number {
  const end = midnight(addDays(day, 1)).getTime()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return Math.max(0, Math.ceil((end - now) / 1000))
}

/** When the next daily starts, on the player's own clock. */
export function nextStart(day: string): string {
  return midnight(addDays(day, 1)).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}
