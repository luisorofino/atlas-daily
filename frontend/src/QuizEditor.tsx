import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { send, type Account } from './account'
import { formatTime, useGet } from './daily'
import Icon from './Icon'
import { currentLanguage, LANGUAGES, texts } from './languages'
import { Failed, Loading } from './Notice'
import Option from './Option'
import PlacePicker from './PlacePicker'
import PlacesLoader from './PlacesLoader'
import {
  CATEGORIES,
  CLUES,
  CUTS,
  draftOf,
  isAnotherQuiz,
  LONGEST,
  newDraft,
  recipeOf,
  REGIONS,
  secondsOf,
  TIME_STEP,
  type Draft,
} from './quizDraft'
import QuizRound from './QuizRound'
import { properAnswer, type QuizDetail, type Recipe } from './quizzes'
import { newGame, type SavedGame } from './savedGame'
import type { Place } from './usePlaces'

/** Making a quiz, or changing one of yours. */
export default function QuizEditor({ account }: { account: Account | null | undefined }) {
  const { slug } = useParams()
  if (account === undefined) return <Loading>{texts().loadingSlow}</Loading>
  if (account === null) {
    return (
      <div className="notice">
        <p>{texts().maker.logIn}</p>
        <Link to="/account">{texts().logIn}</Link>
      </div>
    )
  }
  if (slug) return <Changing path={`/quizzes/${encodeURIComponent(slug)}`} />
  return <PlacesLoader>{(places) => <Editor places={places} />}</PlacesLoader>
}

function Changing({ path }: { path: string }) {
  const { data, error, reload } = useGet<QuizDetail>(path)
  if (!data) return error ? <Failed onRetry={reload}>{error}</Failed> : <Loading />
  if (!data.mine) {
    return (
      <div className="notice">
        <p>{texts().maker.notYours}</p>
        <Link to="/quizzes">{texts().quizzes.all}</Link>
      </div>
    )
  }
  return <PlacesLoader>{(places) => <Editor places={places} before={data} />}</PlacesLoader>
}

// Wait for a pause in the typing before asking the backend for the answers.
const PAUSE = 400

/** The codes of the answers. Only the backend turns a recipe into them. */
function useAnswers(recipe: Recipe | undefined): { codes?: string[]; error?: string } {
  const sent = JSON.stringify(recipe)
  const [answer, setAnswer] = useState<{ sent: string; codes?: string[]; error?: string }>()
  useEffect(() => {
    if (!sent) return
    let closed = false
    const timer = window.setTimeout(() => {
      send<string[]>('POST', '/quizzes/preview', JSON.parse(sent)).then(
        (codes) => !closed && setAnswer({ sent, codes }),
        (error: Error) => !closed && setAnswer({ sent, error: error.message }),
      )
    }, PAUSE)
    return () => {
      closed = true
      window.clearTimeout(timer)
    }
  }, [sent])
  if (!sent) return { codes: [] }
  return answer?.sent === sent ? answer : {}
}

function Editor({ places, before }: { places: Place[]; before?: QuizDetail }) {
  const t = texts().maker
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => (before ? draftOf(before) : newDraft()))
  const change = (part: Partial<Draft>) => setDraft((now) => ({ ...now, ...part }))
  const recipe = recipeOf(draft)
  const { codes, error: noAnswers } = useAnswers(recipe)
  const [trying, setTrying] = useState<SavedGame>()
  const [tried, setTried] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const answers = useMemo(() => {
    const byCode = new Map(places.map((place) => [place.code, place]))
    return codes?.flatMap((code) => byCode.get(code) ?? [])
  }, [codes, places])
  const seconds = secondsOf(draft, answers?.length ?? 0)

  async function save(event: FormEvent) {
    event.preventDefault() // stay on the page
    if (saving || !recipe) return
    setSaving(true)
    setError('')
    try {
      const saved = await send<QuizDetail>(
        before ? 'PUT' : 'POST',
        before ? `/quizzes/${before.slug}` : '/quizzes',
        { title: draft.title, seconds, is_public: draft.isPublic, recipe },
      )
      navigate(`/quizzes/${saved.slug}`)
    } catch (problem) {
      setError((problem as Error).message)
      setSaving(false)
    }
  }

  if (trying && recipe && answers) {
    const quiz: QuizDetail = {
      slug: '',
      title: draft.title,
      seconds,
      answers: answers.length,
      answer: draft.answer,
      clue: draft.clue,
      author: null,
      is_public: false,
      mine: true,
      can_delete: false,
      best: null,
      last_played: null,
      plays: 0,
      recipe,
      codes: codes ?? [],
    }
    return (
      <QuizRound
        quiz={quiz}
        asked={answers}
        places={places}
        game={trying}
        onEnd={(found, taken) => {
          setTrying(undefined)
          setTried(t.tried(found.length, answers.length, formatTime(taken)))
        }}
      />
    )
  }

  return (
    <>
      <p className="back">
        <Link to={before ? `/quizzes/${before.slug}` : '/quizzes'}>
          <Icon name="back" />
          {before ? before.title : texts().quizzes.all}
        </Link>
      </p>
      <h1>{before ? t.change : t.make}</h1>
      {before?.language && before.language !== currentLanguage() && (
        <p className="logged-out">
          {texts().quizzes.otherLanguage(LANGUAGES[before.language].name)}
        </p>
      )}
      <form className="setup" onSubmit={save}>
        <div className="setup-options panel">
          <div className="field">
            <label htmlFor="quiz-title">{t.title}</label>
            <input
              id="quiz-title"
              type="text"
              required
              minLength={3}
              maxLength={60}
              autoComplete="off"
              aria-describedby="quiz-title-hint"
              value={draft.title}
              onChange={(event) => change({ title: event.target.value })}
            />
            <p id="quiz-title-hint" className="hint">
              {t.titleHint(LANGUAGES[before?.language ?? currentLanguage()].name)}
            </p>
          </div>
          <Game draft={draft} change={change} />
          <fieldset>
            <legend>{texts().setup.which}</legend>
            <Pick
              group="by"
              value={draft.byHand ? 'hand' : 'rules'}
              options={{ rules: t.byRules, hand: t.byHand }}
              onPick={(value) => change({ byHand: value === 'hand' })}
            />
          </fieldset>
          {draft.byHand ? (
            <PlacePicker
              places={places}
              picked={draft.picked}
              onChange={(picked) => change({ picked })}
              detail={draft.answer === 'capital' ? capitalsOf : undefined}
            />
          ) : (
            <Rules draft={draft} change={change} />
          )}
          <fieldset className="how-many">
            <legend>{t.time}</legend>
            <div>
              <input
                type="range"
                aria-label={t.time}
                aria-valuetext={formatTime(seconds)}
                min={TIME_STEP}
                max={LONGEST}
                step={TIME_STEP}
                value={seconds}
                onChange={(event) => change({ seconds: event.target.valueAsNumber })}
              />
              <span>{formatTime(seconds)}</span>
            </div>
          </fieldset>
          <fieldset>
            <legend>{t.who}</legend>
            <Pick
              group="public"
              value={draft.isPublic ? 'public' : 'private'}
              options={{ public: t.public, private: t.private }}
              onPick={(value) => change({ isPublic: value === 'public' })}
            />
          </fieldset>
        </div>

        <div className="summary panel quiz-summary">
          <p role="status">{noAnswers ?? (answers ? t.count(answers.length) : '…')}</p>
          {answers && answers.length > 0 && (
            <details>
              <summary>{t.see}</summary>
              <p>{answers.map((place) => properAnswer(place, draft.answer)).join(', ')}</p>
            </details>
          )}
          {before && isAnotherQuiz(before, draft) && <p className="form-error">{t.clears}</p>}
          {tried && <p>{tried}</p>}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="button" disabled={!answers?.length} onClick={() => setTrying(newGame(true))}>
              {t.try}
            </button>
            <button
              type="submit"
              className="primary"
              disabled={!answers?.length}
              aria-disabled={saving || undefined}
            >
              {t.save}
            </button>
          </div>
        </div>
      </form>
    </>
  )
}

const capitalsOf = (place: Place) => place.capitals.join(', ')

type PartProps = { draft: Draft; change: (part: Partial<Draft>) => void }

/** What the player sees and what they type. */
function Game({ draft, change }: PartProps) {
  const t = texts().maker
  const clues = Object.fromEntries(CLUES.map((clue) => [clue, t.clues[clue]]))
  return (
    <>
      <fieldset>
        <legend>{t.clue}</legend>
        <Pick
          group="clue"
          value={draft.clue}
          options={clues}
          // The clue can't be the answer too.
          onPick={(clue) => change({ clue, ...(clue === 'capital' && { answer: 'name' }) })}
        />
      </fieldset>
      <fieldset>
        <legend>{t.answer}</legend>
        <Pick
          group="answer"
          value={draft.answer}
          options={
            draft.clue === 'capital'
              ? { name: t.answers.name }
              : { name: t.answers.name, capital: t.answers.capital }
          }
          onPick={(answer) => change({ answer })}
        />
      </fieldset>
    </>
  )
}

/** Which places, by what they are like. */
function Rules({ draft, change }: PartProps) {
  const t = texts().maker
  const { words, cut } = draft
  return (
    <>
      <Ticks
        title={texts().setup.include}
        all={CATEGORIES}
        ticked={draft.categories}
        name={(category) => t.categories[category]}
        onChange={(categories) => change({ categories })}
      />
      <Ticks
        title={texts().setup.regions}
        all={REGIONS}
        ticked={draft.regions}
        name={(region) => texts().regions[region]}
        onChange={(regions) => change({ regions })}
      />
      <fieldset>
        <legend>{t.letters}</legend>
        <Pick
          group="how"
          value={words.how}
          options={{ any: t.anyLetters, starts: t.starts, contains: t.contains }}
          onPick={(how) => change({ words: { ...words, how } })}
        />
        {words.how !== 'any' && (
          <div className="quiz-words">
            <input
              type="text"
              aria-label={t.letters}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={words.text}
              onChange={(event) => change({ words: { ...words, text: event.target.value } })}
            />
            <Pick
              group="field"
              value={words.field}
              options={{ name: t.inName, capital: t.inCapital }}
              onPick={(field) => change({ words: { ...words, field } })}
            />
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>{t.cut}</legend>
        <Pick
          group="cut"
          value={cut}
          options={{
            all: t.cuts.all,
            ...(Object.fromEntries(CUTS.map((key) => [key, t.cuts[key]])) as Record<
              (typeof CUTS)[number],
              string
            >),
          }}
          onPick={(cut) => change({ cut })}
        />
        {cut !== 'all' && (
          <label className="quiz-count-box">
            {t.howMany}{' '}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={250}
              required
              defaultValue={draft.count}
              onChange={(event) => {
                const count = event.target.valueAsNumber
                if (Number.isInteger(count) && count >= 1 && count <= 250) change({ count })
              }}
            />
          </label>
        )}
      </fieldset>
    </>
  )
}

/** Radio buttons: the values with their texts. */
function Pick<Value extends string>({
  group,
  value,
  options,
  onPick,
}: {
  group: string
  value: Value
  options: Partial<Record<Value, string>>
  onPick: (value: Value) => void
}) {
  return Object.entries<string | undefined>(options).map(([key, text]) => (
    <Option
      key={key}
      type="radio"
      group={group}
      look="chip"
      checked={value === key}
      onChange={() => onPick(key as Value)}
    >
      {text}
    </Option>
  ))
}

function Ticks({
  title,
  all,
  ticked,
  name,
  onChange,
}: {
  title: string
  all: string[]
  ticked: string[]
  name: (item: string) => string
  onChange: (ticked: string[]) => void
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {all.map((item) => (
        <Option
          key={item}
          type="checkbox"
          look="chip"
          checked={ticked.includes(item)}
          onChange={(on) =>
            onChange(on ? [...ticked, item] : ticked.filter((other) => other !== item))
          }
        >
          {name(item)}
        </Option>
      ))}
    </fieldset>
  )
}
