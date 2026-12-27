import type { ReactNode } from 'react'
import { aboutKind } from './kinds'

/** Questions with their answers. The results of practice and of the daily use it. */
export function Reviews({ children }: { children: ReactNode }) {
  return <ul className="reviews">{children}</ul>
}

export function Review({
  kind,
  place,
  flag,
  answer,
  right,
  children,
}: {
  kind: string
  place: string
  flag: string
  answer: string
  right: boolean
  // What the player answered.
  children: ReactNode
}) {
  return (
    <li className={right ? 'right' : 'wrong'}>
      <img src={`/flags/${flag}.svg`} alt="" />
      <div>
        <span className="count">{aboutKind(kind, place)}</span>
        <strong>{answer}</strong>
        <div className="verdict">{children}</div>
      </div>
    </li>
  )
}
