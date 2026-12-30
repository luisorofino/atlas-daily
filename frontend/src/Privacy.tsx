import { texts } from './languages'
import Sections from './Sections'

/** What we know about the players. Change the texts whenever we store something new. */
export default function Privacy() {
  const t = texts().privacyPage
  return (
    <Sections
      title={texts().privacy}
      texts={[
        [t.stored, t.storedText],
        [t.notStored, t.notStoredText],
        [t.why, t.whyText],
        [t.seen, t.seenText],
        [t.browser, t.browserText],
        [t.where, t.whereText],
        [t.leaving, t.leavingText],
        [t.rights, t.rightsText],
        [t.contact, t.contactText],
      ]}
    />
  )
}
