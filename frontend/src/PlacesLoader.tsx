import type { ReactNode } from 'react'
import { usePlaces, type Place } from './usePlaces'

/** Shows the waiting and failure messages, then hands the places to the page. */
export default function PlacesLoader({
  children,
}: {
  children: (places: Place[]) => ReactNode
}) {
  const { result, tryAgain } = usePlaces()

  if (result.status === 'loading') {
    return (
      <p role="status">
        {result.slow
          ? 'The server is waking up. This can take about a minute.'
          : 'Loading…'}
      </p>
    )
  }

  if (result.status === 'failed') {
    return (
      <div role="alert">
        <p>The countries could not be loaded.</p>
        <button onClick={tryAgain}>Try again</button>
      </div>
    )
  }

  return children(result.places)
}
