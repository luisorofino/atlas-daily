import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/besley/index.css'
import '@fontsource-variable/overpass/index.css'
import App from './App'
import './styles/base.css'
import './styles/shell.css'
import './styles/daily.css'
import './styles/round.css'
import './styles/quizzes.css'
import './styles/games.css'
import './styles/practice.css'
import './styles/map.css'
import './styles/places.css'
import './styles/account.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
