import type { ReactNode } from 'react'
import { texts } from './languages'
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
        {result.slow ? texts().wakingUp : texts().loading}
      </Loading>
    )
  }

  if (result.status === 'failed') {
    return <Failed onRetry={tryAgain}>{texts().noPlaces}</Failed>
  }

  return children(result.places)
}
