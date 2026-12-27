/**
 * One small box per question: right, wrong or null for not answered.
 * The text next to it says the same.
 */
export default function Pips({ results }: { results: (boolean | null)[] }) {
  if (results.length > 20) return null // it would be a wall of boxes
  return (
    <div className="pips" aria-hidden="true">
      {results.map((right, i) => (
        <span key={i} className={right === null ? undefined : right ? 'right' : 'wrong'}>
          {right === null ? '–' : right ? '✓' : '✗'}
        </span>
      ))}
    </div>
  )
}
