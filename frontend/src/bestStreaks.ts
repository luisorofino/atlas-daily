// The longest streak in each game and way to play it, only in this browser.
const STORAGE_KEY = 'atlas-daily.streaks'

function read(): Record<string, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {} // storage is blocked, or somebody changed it by hand
  }
}

// The first streaks were saved before there was a choice, and they were with the map.
const keyOf = (game: string, option: string) => (option === 'map' ? game : game + option)

export const bestStreak = (game: string, option: string) =>
  Number(read()[keyOf(game, option)]) || 0

export function saveStreak(game: string, option: string, streak: number) {
  if (streak <= bestStreak(game, option)) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [keyOf(game, option)]: streak }))
  } catch {
    // Without storage, the record only lasts until the page is closed.
  }
}
