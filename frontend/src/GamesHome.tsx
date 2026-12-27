import { useState } from 'react'
import { Link } from 'react-router'
import { bestStreak } from './bestStreaks'
import { GAMES, type GameInfo } from './games'
import Icon from './Icon'
import { texts } from './languages'
import { has } from './search'
import SearchBox from './SearchBox'

/** The best streak in each way of playing it, such as "With the map 4". */
const bestOf = ({ slug, options }: GameInfo) =>
  options
    .map((option) => ({ option, best: bestStreak(slug, option) }))
    .filter(({ best }) => best > 0)
    .map(({ option, best }) => `${texts().games.options[option]} ${best}`)

/** The list of games. */
export default function GamesHome() {
  const t = texts().games
  const [wanted, setWanted] = useState('')
  const found = GAMES.filter(({ slug }) => has(t[slug].title, wanted))
  return (
    <>
      <h1>{texts().gamesTitle}</h1>
      <p className="lead">{t.lead}</p>
      <div className="game-tools">
        <SearchBox label={t.find} text={wanted} onChange={setWanted} />
      </div>
      {/* Always there, so that screen readers read out what changes in it. */}
      <p role="status" className="count">
        {wanted.trim() && t.found(found.length)}
      </p>
      <div className="challenges game-list">
        {found.map((game) => (
          <section key={game.slug} className={`challenge panel tinted ${game.tint}`}>
            <div className="kinds">
              <Icon name={game.icon} />
            </div>
            <h2>
              <Link to={`/games/${game.slug}`}>{t[game.slug].title}</Link>
            </h2>
            <p>{t[game.slug].about}</p>
            {bestOf(game).length > 0 && (
              <div className="challenge-foot">
                <span className="progress">
                  {t.bestStreaks} <strong>{bestOf(game).join(' · ')}</strong>
                </span>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
