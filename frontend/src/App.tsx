import { Link, Navigate, Route, Routes } from 'react-router'
import { useAccount } from './account'
import { AccountPage, Recover, SignUp } from './AccountPages'
import Countries from './Countries'
import Credits from './Credits'
import DailyChallenge from './DailyChallenge'
import DailyHome from './DailyHome'
import Header from './Header'
import MapPage from './MapPage'
import Practice from './Practice'

export default function App() {
  const [account, setAccount] = useAccount()

  return (
    <>
      <Header account={account} />
      <main>
        <Routes>
          {/* The daily is the front page. */}
          <Route path="/" element={<Navigate to="/daily" replace />} />
          <Route path="/daily" element={<DailyHome account={account} />} />
          <Route
            path="/daily/:slug"
            element={<DailyChallenge account={account} setAccount={setAccount} />}
          />
          <Route path="/practice" element={<Practice />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/countries" element={<Countries />} />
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
          <Route
            path="*"
            element={
              <div className="notice">
                <p>This page doesn’t exist.</p>
                <Link to="/daily">Go to the daily</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <footer>
        <Link to="/credits">Credits</Link>
      </footer>
    </>
  )
}
