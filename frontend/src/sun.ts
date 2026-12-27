// Where it is day and night. Close enough for a drawing: the real sun runs up to a
// quarter of an hour early or late, depending on the time of the year.

const YEAR = 365.24 * 24 * 60 * 60 * 1000

/**
 * The longitude where it is midnight. It is 0, Greenwich, when a new daily starts.
 * From there it moves west, 15 degrees every hour, until it comes back from the east.
 */
export function midnightLongitude(time: Date): number {
  const hours = time.getUTCHours() + time.getUTCMinutes() / 60
  return hours <= 12 ? -15 * hours : 360 - 15 * hours
}

/** The latitude where the sun is right overhead: 23 in June, and -23 in December. */
export function sunLatitude(time: Date): number {
  const solstice = Date.UTC(2026, 11, 21, 20, 50) // of December, when it is furthest south
  return -23.44 * Math.cos((2 * Math.PI * (time.getTime() - solstice)) / YEAR)
}
