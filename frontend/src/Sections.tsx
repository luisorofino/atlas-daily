import type { ReactNode } from 'react'

/** A page that is only for reading: a title, and texts with their own titles. */
export default function Sections({ title, texts }: { title: string; texts: [string, ReactNode][] }) {
  return (
    <div className="reading">
      <h1>{title}</h1>
      {texts.map(([heading, text], i) => (
        <section key={i} className="panel">
          <h2>{heading}</h2>
          <p>{text}</p>
        </section>
      ))}
    </div>
  )
}
