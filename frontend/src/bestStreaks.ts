// The longest streak in each game, only in this browser.
const STORAGE_KEY = 'atlas-daily.streaks'

function read(): Record<string, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {} // storage is blocked, or somebody changed it by hand
  }
}

export const bestStreak = (game: string) => Number(read()[game]) || 0

export function saveStreak(game: string, streak: number) {
  if (streak <= bestStreak(game)) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [game]: streak }))
  } catch {
    // Without storage, the record only lasts until the page is closed.
  }
}
