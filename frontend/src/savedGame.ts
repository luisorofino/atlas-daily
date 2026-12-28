/**
 * The quiz being played, kept in this browser so that reloading or closing the page doesn't
 * lose it. The clock goes on meanwhile, as in the daily.
 */
export type SavedGame = {
  startedAt: number
  timed: boolean
  // What the server calls this run. Without one, it isn't for the leaderboard.
  game?: string
  found: string[]
  // How long it took, once it is over. Then it is only kept until the server has it.
  seconds?: number
}

const STORAGE_KEY = 'atlas-daily.quiz-games'
// Nobody goes on with a game without a clock after this long.
const A_DAY = 24 * 60 * 60 * 1000

export const newGame = (timed: boolean, game?: string): SavedGame => ({
  startedAt: Date.now(),
  timed,
  game,
  found: [],
})

/** Each player has their own, for a browser that several people use. */
export const gameKey = (player: string | undefined, slug: string) => `${player ?? ''}/${slug}`

function readAll(): Record<string, SavedGame> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {} // storage is blocked, or somebody changed it by hand
  }
}

function writeAll(games: Record<string, SavedGame>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games))
  } catch {
    // Without storage, the game only lasts until the page is closed.
  }
}

/** The game to go on with, if there is one. Over, if its time ran out meanwhile. */
export function savedGame(key: string, limit: number): SavedGame | undefined {
  const saved = readAll()[key]
  if (!saved || !Array.isArray(saved.found) || !(saved.startedAt <= Date.now())) return undefined
  if (saved.seconds !== undefined) return saved
  const passed = Date.now() - saved.startedAt
  if (saved.timed) return passed < limit * 1000 ? saved : { ...saved, seconds: limit }
  return passed < A_DAY ? saved : undefined
}

export const saveGame = (key: string, game: SavedGame) => writeAll({ ...readAll(), [key]: game })

export function forgetGame(key: string) {
  const games = readAll()
  delete games[key]
  writeAll(games)
}
