import { Fragment, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { useAccount } from './account'
import { AccountPage, Recover, SignUp } from './AccountPages'
import Countries from './Countries'
import Credits from './Credits'
import DailyChallenge from './DailyChallenge'
import DailyHome from './DailyHome'
import Header from './Header'
import LanguagePicker from './LanguagePicker'
import { firstLanguage, saveLanguage, setCurrentLanguage, texts } from './languages'
import MapPage from './MapPage'
import Practice from './Practice'
import QuizEditor from './QuizEditor'
import QuizHome from './QuizHome'
import QuizPage from './QuizPage'

export default function App() {
  const [account, setAccount] = useAccount()
  const [language, setLanguage] = useState(firstLanguage)
  // Before anything below asks for its texts.
  setCurrentLanguage(language)

  return (
    // With another key, everything is drawn and loaded again in the new language.
    <Fragment key={language}>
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
          <Route path="/quizzes" element={<QuizHome account={account} />} />
          <Route path="/quizzes/new" element={<QuizEditor account={account} />} />
          <Route path="/quizzes/:slug/edit" element={<QuizEditor account={account} />} />
          <Route
            path="/quizzes/:slug"
            element={<QuizPage account={account} setAccount={setAccount} />}
          />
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
                <p>{texts().noPage}</p>
                <Link to="/daily">{texts().goToDaily}</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <footer>
        <Link to="/credits">{texts().credits}</Link>
        <LanguagePicker
          onChange={(code) => {
            saveLanguage(code)
            setLanguage(code)
          }}
        />
      </footer>
    </Fragment>
  )
}
