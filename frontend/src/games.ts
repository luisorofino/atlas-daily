import type { ComponentType, ReactNode } from 'react'
import BiggerGame from './BiggerGame'
import type { IconName } from './Icon'
import NeighboursGame from './NeighboursGame'
import RouteGame from './RouteGame'
import type { Tint } from './tints'
import type { Place } from './usePlaces'

/**
 * What every game gets. It asks one question; GamePage does everything around it.
 * It has to take the focus when it appears, for players without a mouse.
 */
export type GameProps = {
  countries: Place[]
  // Every place there is, to recognise what is typed.
  places: Place[]
  // One of the game's own options.
  option: string
  // How many were right before this one, so that a game can get harder.
  streak: number
  // Call it once, when the question is over. `text` says what the answer was.
  onEnd: (won: boolean, text: string) => void
  // Once it is over: the text and the button to go on. The game decides where to put it.
  outcome: ReactNode
}

export type GameInfo = {
  // Its address, and the name of its texts in text/en.tsx.
  slug: 'bigger' | 'neighbours' | 'route'
  icon: IconName
  tint: Tint
  // Ways to play it, the first one being the usual one. Each has its own best streak.
  options: string[]
  Game: ComponentType<GameProps>
}

// To add a game: a component that asks one question, a line here, and its texts.
export const GAMES: GameInfo[] = [
  {
    slug: 'bigger',
    icon: 'bars',
    tint: 'orange',
    options: ['both', 'population', 'area'],
    Game: BiggerGame,
  },
  {
    slug: 'neighbours',
    icon: 'shape',
    tint: 'green',
    options: ['map', 'noMap'],
    Game: NeighboursGame,
  },
  { slug: 'route', icon: 'route', tint: 'violet', options: ['map', 'noMap'], Game: RouteGame },
]
