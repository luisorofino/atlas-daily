import { useState } from 'react'
import { Link } from 'react-router'
import type { Account } from './account'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import { texts } from './languages'
import Level from './Level'
import { Failed, Loading } from './Notice'
import Option from './Option'
import {
  DIFFICULTIES,
  mostPlayed,
  recentlyPlayed,
  type Difficulty,
  type Quiz,
} from './quizzes'
import { has } from './search'
import SearchBox from './SearchBox'
import { tintOf } from './tints'

/** Every quiz in the language of the page: ours, yours and those of other players. */
export default function QuizHome({ account }: { account: Account | null | undefined }) {
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  // Another key loads the list again, for the player who has just logged in or out.
  return <Quizzes key={account?.username} />
}

// How many the short lists at the side have.
const SHORT = 3

function Quizzes() {
  const t = texts().quizzes
  const { data, error, reload } = useGet<Quiz[]>('/quizzes')
  const [wanted, setWanted] = useState('')
  // None ticked means any of them.
  const [levels, setLevels] = useState<Difficulty[]>([])
  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />

  const searching = wanted.trim() !== '' || levels.length > 0
  const found = data.filter(
    ({ title, difficulty }) =>
      has(title, wanted) && (levels.length === 0 || levels.includes(difficulty)),
  )
  const groups = [
    { title: t.yours, quizzes: found.filter((quiz) => quiz.mine) },
    { title: t.ours, quizzes: found.filter((quiz) => quiz.author === null) },
    { title: t.players, quizzes: found.filter((quiz) => quiz.author !== null && !quiz.mine) },
  ]
  // The short lists. Another one is a line here.
  const lists = [
    {
      title: t.recent,
      quizzes: recentlyPlayed(data, SHORT),
      note: ({ best, answers }: Quiz) => best && texts().days.score(best.found, answers),
    },
    {
      title: t.mostPlayed,
      quizzes: mostPlayed(data, SHORT),
      note: ({ plays }: Quiz) => t.plays(plays),
    },
  ].filter(({ quizzes }) => quizzes.length > 0)
  return (
    <>
      <h1>{texts().quizzesTitle}</h1>
      <p className="lead">{t.lead}</p>
      <div className="quiz-lead">
        <SearchBox label={t.find} text={wanted} onChange={setWanted} />
        <Link to="/quizzes/new">
          <Icon name="plus" />
          {texts().maker.make}
        </Link>
      </div>
      <fieldset className="quiz-levels">
        <legend>{t.difficulty}</legend>
        <Option
          type="checkbox"
          look="chip"
          checked={levels.length === 0}
          onChange={() => setLevels([])}
        >
          {t.anyLevel}
        </Option>
        {DIFFICULTIES.map((level) => (
          <Option
            key={level}
            type="checkbox"
            look="chip"
            checked={levels.includes(level)}
            onChange={(on) =>
              setLevels(on ? [...levels, level] : levels.filter((other) => other !== level))
            }
          >
            {t.levels[level]}
          </Option>
        ))}
      </fieldset>
      {/* Always there, so that screen readers read out what changes in it. */}
      <p role="status" className="count">
        {searching && t.found(found.length)}
      </p>
      <div className={lists.length > 0 ? `with-lists ${searching ? 'searching' : ''}` : undefined}>
        {lists.length > 0 && (
          <aside>
            {lists.map(({ title, quizzes, note }) => (
              <section key={title} className="panel">
                <h2>{title}</h2>
                <ul>
                  {quizzes.map((quiz) => (
                    <li key={quiz.slug}>
                      <Icon name={iconOf(quiz.clue)} />
                      <div>
                        <Link to={`/quizzes/${quiz.slug}`}>{quiz.title}</Link>
                        <small>{note(quiz)}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </aside>
        )}
        <div>
          {groups
            .filter(({ quizzes }) => quizzes.length > 0)
            .map(({ title, quizzes }) => (
              <section key={title} className="section">
                <h2>{title}</h2>
                <div className="challenges quizzes">
                  {quizzes.map((quiz) => (
                    <QuizCard key={quiz.slug} quiz={quiz} />
                  ))}
                </div>
              </section>
            ))}
        </div>
      </div>
    </>
  )
}

// A clue that isn't here gets the first one.
const ICONS = {
  list: 'list',
  map: 'pin',
  flag: 'flag',
  shape: 'shape',
  capital: 'capital',
  none: 'hidden',
} as const
const iconOf = (clue: string) => ICONS[clue as keyof typeof ICONS] ?? 'list'

/** The whole card can be clicked, but only the title is the link. */
function QuizCard({ quiz }: { quiz: Quiz }) {
  const t = texts().quizzes
  const { slug, title, answers, seconds, best } = quiz
  return (
    <section className={`challenge panel tinted ${tintOf(slug)}`}>
      <div className="kinds">
        <Icon name={iconOf(quiz.clue)} />
      </div>
      <h3>
        <Link to={`/quizzes/${slug}`}>{title}</Link>
      </h3>
      <p>
        {t.what[quiz.answer][quiz.clue]}. {t.size(answers, formatTime(seconds))}.
      </p>
      <p className="quiz-level">
        <Level difficulty={quiz.difficulty} />
      </p>
      <div className="challenge-foot">
        <span className="count">
          {quiz.author && !quiz.mine && t.by(quiz.author)}
          {quiz.mine && (quiz.is_public ? t.public : t.private)}
        </span>
        {best && (
          <span className="progress finished">
            ✓ {texts().days.score(best.found, answers)}
          </span>
        )}
      </div>
    </section>
  )
}
