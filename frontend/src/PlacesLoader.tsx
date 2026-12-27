import type { ReactNode } from 'react'
import { Failed, Loading } from './Notice'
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
      <Loading>
        {result.slow
          ? 'The server is waking up. This can take about a minute.'
          : 'Loading…'}
      </Loading>
    )
  }

  if (result.status === 'failed') {
    return <Failed onRetry={tryAgain}>The countries could not be loaded.</Failed>
  }

  return children(result.places)
}
