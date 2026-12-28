import { Link, NavLink } from 'react-router'
import type { Account } from './account'
import Avatar from './Avatar'
import Icon, { type IconName } from './Icon'
import { texts } from './languages'

// The name is that of its text in text/en.tsx.
type Section = {
  to: string
  name: 'daily' | 'practice' | 'quizzesTitle' | 'gamesTitle' | 'map' | 'countries'
  icon: IconName
}

// To add a section, add it to one of these lists.
const MAIN: Section[] = [
  { to: '/daily', name: 'daily', icon: 'day' },
  { to: '/practice', name: 'practice', icon: 'compass' },
  { to: '/quizzes', name: 'quizzesTitle', icon: 'list' },
  { to: '/games', name: 'gamesTitle', icon: 'dice' },
]
const EXPLORE: Section[] = [
  { to: '/map', name: 'map', icon: 'map' },
  { to: '/countries', name: 'countries', icon: 'flag' },
]

/**
 * The name, the main sections, the two to look things up, and your profile.
 * On a phone, the main ones move to the bottom of the screen, next to the thumb.
 */
export default function Header({ account }: { account: Account | null | undefined }) {
  return (
    <header>
      {/* The first stop of the Tab key. Only shown while it has the focus. */}
      <a
        href="#main"
        className="skip"
        onClick={(event) => {
          event.preventDefault() // the address stays the same
          document.getElementById('main')!.focus()
        }}
      >
        {texts().skipToContent}
      </a>
      <Link to="/" className="brand">
        <Icon name="globe" />
        <span>Atlas Daily</span>
      </Link>
      <Sections name={texts().main} className="main-nav" sections={MAIN} />
      <Sections name={texts().explore} className="explore-nav" sections={EXPLORE} />
      {account === null ? (
        <NavLink to="/account" className="log-in">
          {texts().logIn}
        </NavLink>
      ) : (
        <NavLink to="/account" className="profile" title={account?.display_name}>
          {account ? <Avatar name={account.display_name} /> : <Icon name="person" />}
          <span className="hidden-text">{texts().profile}</span>
        </NavLink>
      )}
    </header>
  )
}

function Sections({
  name,
  className,
  sections,
}: {
  name: string
  className: string
  sections: Section[]
}) {
  return (
    <nav aria-label={name} className={className}>
      {/* NavLink marks the link of the current page with aria-current. */}
      {sections.map((section) => (
        <NavLink key={section.to} to={section.to}>
          <Icon name={section.icon} />
          {texts()[section.name]}
        </NavLink>
      ))}
    </nav>
  )
}
