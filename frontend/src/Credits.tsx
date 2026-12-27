import { texts } from './languages'

export default function Credits() {
  const t = texts().creditsPage
  const sections = [
    [t.data, t.dataText],
    [t.flags, t.flagsText],
    [t.map, t.mapText],
    [t.typefaces, t.typefacesText],
  ] as const

  return (
    <div className="reading">
      <h1>{texts().credits}</h1>
      {sections.map(([title, text], i) => (
        <section key={i} className="panel">
          <h2>{title}</h2>
          <p>{text}</p>
        </section>
      ))}
    </div>
  )
}
