import en, { type Texts } from './text/en'
import es from './text/es'

type Language = {
  // In the language itself, so that you find yours whatever the page is in.
  name: string
  texts: Texts
  // How dates are written.
  locale: string
  // Words that a typed answer may have or not at the start: "La Habana" or "Habana".
  articles: string[]
  and: string
}

// A new language is a line here and its file. data/languages/README.md has all the steps.
export const LANGUAGES: Record<string, Language> = {
  en: { name: 'English', texts: en, locale: 'en-GB', articles: ['the'], and: 'and' },
  es: {
    name: 'Español',
    texts: es,
    locale: 'es-ES',
    articles: ['el', 'la', 'los', 'las'],
    and: 'y',
  },
}

const DEFAULT = 'en'
const STORAGE_KEY = 'atlas-daily.language'

/** The one chosen before, or else the first one of the browser's that we have. */
export function firstLanguage(): string {
  let saved
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    // The browser blocks storage.
  }
  const wanted = [saved, ...navigator.languages.map((tag) => tag.split('-')[0])]
  return wanted.find((code) => code && Object.hasOwn(LANGUAGES, code)) ?? DEFAULT
}

let current = DEFAULT

/** The code of the language the page is in, such as "es". */
export const currentLanguage = () => current
export const language = () => LANGUAGES[current]
/** Every word of the page, in its language. */
export const texts = () => LANGUAGES[current].texts

/** App calls this, and then draws everything again. */
export function setCurrentLanguage(code: string) {
  current = code
  document.documentElement.lang = code
}

export function saveLanguage(code: string) {
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // Then it is only for this visit.
  }
}

/** Asks the backend to answer in the language of the page. Without it, that is English. */
export function inLanguage(path: string): string {
  if (current === DEFAULT) return path
  return `${path}${path.includes('?') ? '&' : '?'}lang=${current}`
}
