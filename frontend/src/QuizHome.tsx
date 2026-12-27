import { Link } from 'react-router'
import type { Account } from './account'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import { texts } from './languages'
import { Failed, Loading } from './Notice'
import type { Quiz } from './quizzes'
import { tintOf } from './tints'

/** Every quiz in the language of the page: ours, yours and those of other players. */
export default function QuizHome({ account }: { account: Account | null | undefined }) {
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  // Another key loads the list again, for the player who has just logged in or out.
  return <Quizzes key={account?.username} />
}

function Quizzes() {
  const t = texts().quizzes
  const { data, error, reload } = useGet<Quiz[]>('/quizzes')
  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />

  const groups = [
    { title: t.yours, quizzes: data.filter((quiz) => quiz.mine) },
    { title: t.ours, quizzes: data.filter((quiz) => quiz.author === null) },
    { title: t.players, quizzes: data.filter((quiz) => quiz.author !== null && !quiz.mine) },
  ]
  return (
    <>
      <h1>{texts().quizzesTitle}</h1>
      <div className="actions quiz-lead">
        <p className="lead">{t.lead}</p>
        <Link to="/quizzes/new">
          <Icon name="plus" />
          {texts().maker.make}
        </Link>
      </div>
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
    </>
  )
}

// A clue that isn't here gets the first one.
const ICONS = { list: 'list', map: 'pin', flag: 'flag', shape: 'shape', capital: 'capital' } as const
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
