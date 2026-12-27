import { Link, NavLink, Route, Routes } from 'react-router'
import { useAccount } from './account'
import { AccountPage, Recover, SignUp } from './AccountPages'
import Countries from './Countries'
import Credits from './Credits'
import DailyChallenge from './DailyChallenge'
import DailyHome from './DailyHome'
import MapPage from './MapPage'
import Practice from './Practice'

export default function App() {
  const [account, setAccount] = useAccount()

  return (
    <>
      <header>
        <Link to="/" className="brand">
          Atlas Daily
        </Link>
        {/* NavLink marks the link of the current page with aria-current. */}
        <nav>
          <NavLink to="/daily">Daily</NavLink>
          <NavLink to="/">Countries</NavLink>
          <NavLink to="/practice">Practice</NavLink>
          <NavLink to="/map">Map</NavLink>
          <NavLink to="/account">{account === null ? 'Log in' : 'Account'}</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Countries />} />
          <Route path="/daily" element={<DailyHome account={account} />} />
          <Route
            path="/daily/:slug"
            element={<DailyChallenge account={account} setAccount={setAccount} />}
          />
          <Route path="/practice" element={<Practice />} />
          <Route path="/map" element={<MapPage />} />
          <Route
            path="/account"
            element={<AccountPage account={account} setAccount={setAccount} />}
          />
          <Route
            path="/signup"
            element={<SignUp account={account} setAccount={setAccount} />}
          />
          <Route path="/recover" element={<Recover setAccount={setAccount} />} />
          <Route path="/credits" element={<Credits />} />
          <Route path="*" element={<p className="notice">This page doesn’t exist.</p>} />
        </Routes>
      </main>
      <footer>
        <Link to="/credits">Credits</Link>
      </footer>
    </>
  )
}
