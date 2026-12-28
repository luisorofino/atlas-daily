// The five colours that political maps use to tell neighbours apart. Each is a class in
// styles/base.css that sets --tint, and everything inside takes its colour from that.
export const TINTS = ['yellow', 'green', 'pink', 'violet', 'orange'] as const
export type Tint = (typeof TINTS)[number]

/** Always the same colour for the same text, so a player keeps theirs everywhere. */
export function tintOf(text: string): Tint {
  let sum = 0
  for (const letter of text) sum = (sum * 33 + letter.codePointAt(0)!) % 9973
  return TINTS[sum % TINTS.length]
}

// Colours chosen by hand. A challenge that isn't here gets one from its slug, so this
// list only needs a line when that colour isn't the one you want.
const CHALLENGE_TINTS: Record<string, Tint> = {
  classic: 'yellow',
  map: 'green',
  shape: 'violet',
}

export const challengeTint = (slug: string): Tint => CHALLENGE_TINTS[slug] ?? tintOf(slug)
