import { Link, Route, Routes } from 'react-router'
import Countries from './Countries'
import Credits from './Credits'

export default function App() {
  return (
    <>
      <header>
        <Link to="/">Atlas Daily</Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Countries />} />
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
