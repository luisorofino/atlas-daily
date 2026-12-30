import { texts } from './languages'
import Sections from './Sections'

export default function Credits() {
  const t = texts().creditsPage
  return (
    <Sections
      title={texts().credits}
      texts={[
        [t.code, t.codeText],
        [t.data, t.dataText],
        [t.flags, t.flagsText],
        [t.map, t.mapText],
        [t.typefaces, t.typefacesText],
        [t.packages, t.packagesText],
      ]}
    />
  )
}
