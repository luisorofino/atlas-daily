import { Link, NavLink } from 'react-router'
import type { Account } from './account'
import Avatar from './Avatar'
import Icon, { type IconName } from './Icon'

type Section = { to: string; name: string; icon: IconName }

// To add a section, add it to one of these lists.
const MAIN: Section[] = [
  { to: '/daily', name: 'Daily', icon: 'day' },
  { to: '/practice', name: 'Practice', icon: 'compass' },
]
const EXPLORE: Section[] = [
  { to: '/map', name: 'Map', icon: 'map' },
  { to: '/countries', name: 'Countries', icon: 'flag' },
]

/**
 * The name, the two main sections, the two to look things up, and your profile.
 * On a phone, the main ones move to the bottom of the screen, next to the thumb.
 */
export default function Header({ account }: { account: Account | null | undefined }) {
  return (
    <header>
      <Link to="/" className="brand">
        <Icon name="globe" />
        <span>Atlas Daily</span>
      </Link>
      <Sections name="Main" className="main-nav" sections={MAIN} />
      <Sections name="Explore" className="explore-nav" sections={EXPLORE} />
      {account === null ? (
        <NavLink to="/account" className="log-in">
          Log in
        </NavLink>
      ) : (
        <NavLink to="/account" className="profile" title={account?.display_name}>
          {account ? <Avatar name={account.display_name} /> : <Icon name="person" />}
          <span className="hidden-text">Profile</span>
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
          {section.name}
        </NavLink>
      ))}
    </nav>
  )
}
