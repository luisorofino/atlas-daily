import { groupPlaces } from './groupPlaces'
import { texts } from './languages'
import Outline from './Outline'
import { figure, properAnswer, type QuizDetail } from './quizzes'
import type { Place } from './usePlaces'

type Props = {
  quiz: QuizDetail
  asked: Place[]
  found: string[]
  // Once it is over, the missing ones are shown too.
  over?: boolean
}

/** Every answer: a gap until it is found. In order if the quiz has one, or by region. */
export default function QuizAnswers(props: Props) {
  const { quiz, asked, found } = props
  if (quiz.recipe.cut) return <Slots {...props} places={asked} />
  const groups = groupPlaces(asked).filter(({ places }) => places.length > 0)
  if (groups.length === 1) return <Slots {...props} places={asked} />
  return groups.map(({ id, title, places }) => (
    <section key={id} className="slot-group">
      <h3>
        {title}{' '}
        <span className="count">
          {places.filter(({ code }) => found.includes(code)).length}/{places.length}
        </span>
      </h3>
      <Slots {...props} places={places} />
    </section>
  ))
}

function Slots({ quiz, places, found, over }: Props & { places: Place[] }) {
  const { cut } = quiz.recipe
  const List = cut ? 'ol' : 'ul'
  return (
    <List className={cut ? 'slots numbered' : 'slots'}>
      {places.map((place, index) => {
        const right = found.includes(place.code)
        return (
          <li key={place.code} className={right ? 'right' : over ? 'wrong' : 'empty'}>
            {cut && <b>{index + 1}</b>}
            {(right || over) && <Picture quiz={quiz} place={place} />}
            <div>
              {right || over ? (
                <Answer quiz={quiz} place={place} right={right} />
              ) : (
                <span className="hidden-text">{texts().quizzes.missing}</span>
              )}
              {/* Below the name, which needs all the width. */}
              {cut && <small>{figure(place, cut)}</small>}
            </div>
          </li>
        )
      })}
    </List>
  )
}

function Picture({ quiz, place }: { quiz: QuizDetail; place: Place }) {
  return quiz.clue === 'shape' && place.shape ? (
    <Outline shape={place.shape} text="" />
  ) : (
    <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
  )
}

function Answer({ quiz, place, right }: { quiz: QuizDetail; place: Place; right: boolean }) {
  // What goes with the answer: the capital's country, or the clue it was.
  const other =
    quiz.answer === 'capital' ? place.name : quiz.clue === 'capital' && place.capitals.join(', ')
  return (
    <span>
      <span className="hidden-text">{right ? '' : `${texts().quizzes.missing}: `}</span>
      {properAnswer(place, quiz.answer)}
      {other && <small> {other}</small>}
    </span>
  )
}
