import { Link, NavLink, Route, Routes } from 'react-router'
import Countries from './Countries'
import Credits from './Credits'
import Practice from './Practice'

export default function App() {
  return (
    <>
      <header>
        <Link to="/" className="brand">
          Atlas Daily
        </Link>
        {/* NavLink marks the link of the current page with aria-current. */}
        <nav>
          <NavLink to="/">Countries</NavLink>
          <NavLink to="/practice">Practice</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Countries />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/credits" element={<Credits />} />
          <Route path="*" element={<p>This page doesn’t exist.</p>} />
        </Routes>
      </main>
      <footer>
        <Link to="/credits">Credits</Link>
      </footer>
    </>
  )
}
