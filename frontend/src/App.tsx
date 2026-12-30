import { Fragment, useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { LoggedOut, send, useAccount, type Account } from './account'
import { AccountPage, Recover, SignUp } from './AccountPages'
import Content from './Content'
import Countries from './Countries'
import Credits from './Credits'
import DailyChallenge from './DailyChallenge'
import DailyHome from './DailyHome'
import GamePage from './GamePage'
import GamesHome from './GamesHome'
import Header from './Header'
import { firstLanguage, LANGUAGES, saveLanguage, setCurrentLanguage, texts } from './languages'
import MapPage from './MapPage'
import PlayerPage from './PlayerPage'
import Practice from './Practice'
import Privacy from './Privacy'
import QuizEditor from './QuizEditor'
import QuizHome from './QuizHome'
import QuizPage from './QuizPage'

export default function App() {
  const [account, setAccount] = useAccount()
  const [language, setLanguage] = useState(firstLanguage)
  // The language of the account wins, on any device, from the moment we know it.
  const theirs = account?.language
  const [known, setKnown] = useState(theirs)
  if (theirs !== known) {
    setKnown(theirs)
    if (theirs && Object.hasOwn(LANGUAGES, theirs)) setLanguage(theirs)
  }
  // Also kept in this browser, so that the next visit starts in it.
  useEffect(() => {
    if (theirs) saveLanguage(theirs)
  }, [theirs])
  // Before anything below asks for its texts.
  setCurrentLanguage(language)

  async function chooseLanguage(code: string) {
    if (account) {
      try {
        setAccount(await send<Account>('PUT', '/me/language', { language: code }))
      } catch (problem) {
        if (!(problem instanceof LoggedOut)) throw problem
        setAccount(null)
      }
    }
    saveLanguage(code)
    setLanguage(code)
  }

  return (
    // With another key, everything is drawn and loaded again in the new language.
    <Fragment key={language}>
      <Header account={account} />
      <Content>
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
          <Route path="/games" element={<GamesHome />} />
          <Route path="/games/:slug" element={<GamePage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/players/:id" element={<PlayerPage account={account} />} />
          <Route path="/countries" element={<Countries />} />
          <Route
            path="/account"
            element={
              <AccountPage
                account={account}
                setAccount={setAccount}
                chooseLanguage={chooseLanguage}
              />
            }
          />
          <Route
            path="/signup"
            element={<SignUp account={account} setAccount={setAccount} />}
          />
          <Route path="/recover" element={<Recover setAccount={setAccount} />} />
          <Route path="/credits" element={<Credits />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route
            path="*"
            element={
              <div className="notice">
                <h1>{texts().noPage}</h1>
                <Link to="/daily">{texts().goToDaily}</Link>
              </div>
            }
          />
        </Routes>
      </Content>
      <footer>
        <Link to="/credits">{texts().credits}</Link>
        <Link to="/privacy">{texts().privacy}</Link>
      </footer>
    </Fragment>
  )
}
