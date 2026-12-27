import type { ReactNode } from 'react'
import Icon from './Icon'
import { texts } from './languages'

/** What a page shows while it waits for something. */
export function Loading({ children = texts().loading }: { children?: ReactNode }) {
  return (
    <div className="notice">
      <span className="waiting">
        <Icon name="globe" />
      </span>
      <p role="status">{children}</p>
    </div>
  )
}

/** What a page shows when something could not be loaded. */
export function Failed({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <div role="alert" className="notice">
      <p>{children}</p>
      <button type="button" className="primary" onClick={onRetry}>
        {texts().tryAgain}
      </button>
    </div>
  )
}
