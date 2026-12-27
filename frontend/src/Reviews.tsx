import type { ReactNode } from 'react'
import { aboutKind } from './kinds'
import Outline from './Outline'

/** Questions with their answers. The results of practice and of the daily use it. */
export function Reviews({ children }: { children: ReactNode }) {
  return <ul className="reviews">{children}</ul>
}

export function Review({
  kind,
  place,
  flag,
  shape,
  answer,
  right,
  children,
}: {
  kind: string
  place: string
  flag: string
  shape?: string | null
  answer: string
  right: boolean
  // What the player answered.
  children: ReactNode
}) {
  return (
    <li className={right ? 'right' : 'wrong'}>
      {kind === 'shape' && shape ? (
        <Outline shape={shape} text="" />
      ) : (
        <img src={`/flags/${flag}.svg`} alt="" />
      )}
      <div>
        <span className="count">{aboutKind(kind, place)}</span>
        <strong>{answer}</strong>
        <div className="verdict">{children}</div>
      </div>
    </li>
  )
}
