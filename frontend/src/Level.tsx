import { texts } from './languages'
import { DIFFICULTIES, type Difficulty } from './quizzes'

const WIDTH = 24 / DIFFICULTIES.length

/** How difficult a quiz is: a bar for each level up to its own, and its name. */
export default function Level({ difficulty }: { difficulty: Difficulty }) {
  const t = texts().quizzes
  const level = DIFFICULTIES.indexOf(difficulty)
  return (
    <>
      <svg className="icon level" viewBox="0 0 24 24" aria-hidden="true">
        {DIFFICULTIES.map((name, i) => (
          <path
            key={name}
            className={i <= level ? undefined : 'off'}
            d={`M${(i + 0.5) * WIDTH} 20v${-16 * ((i + 1) / DIFFICULTIES.length)}`}
          />
        ))}
      </svg>
      <span>
        <span className="hidden-text">{t.difficulty}: </span>
        {t.levels[difficulty]}
      </span>
    </>
  )
}
