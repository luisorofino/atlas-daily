import { Link } from 'react-router'
import { bestStreak } from './bestStreaks'
import { GAMES, type GameInfo } from './games'
import Icon from './Icon'
import { texts } from './languages'

/** The longest streak in a game, whatever the option. */
const bestOf = ({ slug, options }: GameInfo) =>
  Math.max(...['', ...options].map((option) => bestStreak(slug + option)))

/** The list of games. */
export default function GamesHome() {
  const t = texts().games
  return (
    <>
      <h1>{texts().gamesTitle}</h1>
      <p className="lead">{t.lead}</p>
      <div className="challenges">
        {GAMES.map((game) => (
          <section key={game.slug} className={`challenge panel tinted ${game.tint}`}>
            <div className="kinds">
              <Icon name={game.icon} />
            </div>
            <h2>
              <Link to={`/games/${game.slug}`}>{t[game.slug].title}</Link>
            </h2>
            <p>{t[game.slug].about}</p>
            {bestOf(game) > 0 && (
              <div className="challenge-foot">
                <span className="progress finished">{t.best(bestOf(game))}</span>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
