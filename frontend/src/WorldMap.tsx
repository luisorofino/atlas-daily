import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom'
import { memo, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { texts } from './languages'
import { HEIGHT, placeAt, WIDTH, type DrawnMap } from './worldMap'

// Enough to tell apart the two halves of the island of Saint Martin on a phone.
const MAX_ZOOM = 150
const PAN_STEP = 60

/** The world map. Drag, pinch, wheel, buttons or keys to move; `onPick` gets clicks. */
export default function WorldMap({
  drawn,
  marks,
  onPick,
  show,
  startAt,
}: {
  drawn: DrawnMap
  // Extra class names by place code, such as { ES: 'chosen' }.
  marks: Record<string, string>
  onPick: (code: string) => void
  // When set, the map moves to this place.
  show?: string
  // The map opens with all of these in view, instead of the whole world.
  startAt?: string[]
}) {
  const t = texts().worldMap
  const svg = useRef<SVGSVGElement>(null)
  const layer = useRef<SVGGElement>(null)
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null)
  const [view, setView] = useState(zoomIdentity)

  // d3-zoom listens to the mouse, the wheel and fingers, and tells us the new view.
  useEffect(() => {
    const behavior = zoom<SVGSVGElement, unknown>()
      .extent([[0, 0], [WIDTH, HEIGHT]])
      .translateExtent([[0, 0], [WIDTH, HEIGHT]])
      .scaleExtent([1, MAX_ZOOM])
      .clickDistance(4) // a hand that shakes a little is still clicking
      .on('zoom', (event) => setView(event.transform))
    zoomer.current = behavior
    // Two quick clicks are two answers, not a request to zoom.
    const selection = select(svg.current!).call(behavior).on('dblclick.zoom', null)
    return () => void selection.on('.zoom', null)
  }, [])

  useEffect(() => {
    const place = show && layer.current!.querySelector<SVGGElement>(`[data-code="${show}"]`)
    if (!place) return
    const { x, y, width, height } = place.getBBox()
    // Close enough to see the place, far enough to see where in the world it is.
    const fits = Math.min(WIDTH / width, HEIGHT / height) / 3
    select(svg.current!)
      .call(zoomer.current!.scaleTo, Math.max(1, Math.min(fits, 5)))
      .call(zoomer.current!.translateTo, x + width / 2, y + height / 2)
  }, [show])

  useEffect(() => {
    if (!startAt) return
    const boxes = startAt
      .map((code) => layer.current!.querySelector<SVGGElement>(`[data-code="${code}"]`))
      .flatMap((place) => place?.getBBox() ?? [])
    const left = Math.min(...boxes.map(({ x }) => x))
    const top = Math.min(...boxes.map(({ y }) => y))
    const width = Math.max(...boxes.map((box) => box.x + box.width)) - left
    const height = Math.max(...boxes.map((box) => box.y + box.height)) - top
    // Some water around them. When they are all over the world, that is no zoom at all.
    const fits = Math.min(WIDTH / width, HEIGHT / height) * 0.85
    if (boxes.length === 0 || fits < 1.2) return
    select(svg.current!)
      .call(zoomer.current!.scaleTo, Math.min(fits, 12))
      .call(zoomer.current!.translateTo, left + width / 2, top + height / 2)
    // Only when it opens. After that, the player moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Firefox, while a view changes quickly, stretches an old picture of the map and
  // leaves it blurry afterwards. A change of style that looks the same makes it draw
  // again. It has to wait until Firefox sees the map as still (about 0.4 s).
  useEffect(() => {
    const timer = setTimeout(() => {
      const { style } = layer.current!
      style.shapeRendering = style.shapeRendering ? '' : 'geometricPrecision'
    }, 600)
    return () => clearTimeout(timer)
  }, [view])

  const zoomBy = (factor: number) =>
    select(svg.current!).call(zoomer.current!.scaleBy, factor)
  const panBy = (x: number, y: number) =>
    select(svg.current!).call(zoomer.current!.translateBy, x / view.k, y / view.k)
  const showAll = () =>
    select(svg.current!).call(zoomer.current!.transform, zoomIdentity)

  /** Picks the place at a point of the screen, if there is one. */
  function pick(clientX: number, clientY: number) {
    // The matrix goes from the drawing to the screen; its inverse goes back.
    const matrix = layer.current!.getScreenCTM()!
    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    const under = document.elementFromPoint(clientX, clientY)
    const shape = under?.getAttribute('data-code') ?? undefined
    const code = placeAt(drawn, point, shape, matrix.a)
    if (code) onPick(code)
  }

  function onKeyDown(event: KeyboardEvent) {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => panBy(PAN_STEP, 0),
      ArrowRight: () => panBy(-PAN_STEP, 0),
      ArrowUp: () => panBy(0, PAN_STEP),
      ArrowDown: () => panBy(0, -PAN_STEP),
      '+': () => zoomBy(1.5),
      '=': () => zoomBy(1.5), // the same key as + without Shift
      '-': () => zoomBy(1 / 1.5),
      '0': showAll,
      Enter: () => {
        const box = svg.current!.getBoundingClientRect()
        pick(box.left + box.width / 2, box.top + box.height / 2)
      },
    }
    // Leave the browser's own shortcuts alone, such as Ctrl and +.
    if (event.ctrlKey || event.metaKey || event.altKey || !actions[event.key]) return
    event.preventDefault()
    actions[event.key]()
  }

  return (
    // Once a place is marked, the others fade, so that it is found at a glance.
    <div className={Object.keys(marks).length > 0 ? 'map marked' : 'map'}>
      <svg
        ref={svg}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        tabIndex={0}
        role="application"
        aria-label={t.label}
        aria-describedby="map-keys"
        onClick={(event) => pick(event.clientX, event.clientY)}
        onKeyDown={onKeyDown}
      >
        <g ref={layer} transform={view.toString()}>
          <Drawing drawn={drawn} marks={marks} />
        </g>
      </svg>
      {/* Only shown while the map is used with the keyboard. */}
      <span className="crosshair" aria-hidden="true" />
      <div className="map-buttons">
        <button type="button" aria-label={t.zoomIn} onClick={() => zoomBy(2)}>
          +
        </button>
        <button type="button" aria-label={t.zoomOut} onClick={() => zoomBy(0.5)}>
          −
        </button>
        <button type="button" onClick={showAll}>
          {t.wholeWorld}
        </button>
      </div>
      <p id="map-keys" className="hidden-text">
        {t.keys}
      </p>
    </div>
  )
}

/** The shapes and dots. With memo, moving the map doesn't draw them all again. */
const Drawing = memo(function Drawing({
  drawn,
  marks,
}: {
  drawn: DrawnMap
  marks: Record<string, string>
}) {
  return (
    <>
      {drawn.shapes.map(({ code, path, tint }) => (
        <path
          key={code ?? 'other'}
          className={`land ${tint ?? ''} ${code ? (marks[code] ?? 'place') : ''}`}
          data-code={code}
          d={path}
        />
      ))}
      {/* A dot is a line of no length with round ends, because a line can keep its
          width while the map zooms. A circle would grow. */}
      {drawn.markers.map(({ code, x, y }) => (
        <g key={code} data-code={code} className={`dot ${marks[code] ?? ''}`}>
          <path className="dot-edge" d={`M${x} ${y}h0`} />
          <path className="dot-fill" d={`M${x} ${y}h0`} />
        </g>
      ))}
    </>
  )
})
