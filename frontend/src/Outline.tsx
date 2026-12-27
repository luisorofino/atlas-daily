/**
 * The outline of a place, in the colour of the text. The file is used as a stencil, so
 * the same one works on a light and on a dark page.
 */
export default function Outline({ shape, text }: { shape: string; text: string }) {
  return (
    <div
      className="outline"
      role="img"
      aria-label={text}
      style={{ maskImage: `url(/shapes/${shape}.svg)` }}
    />
  )
}
