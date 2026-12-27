import { geoCircle } from 'd3-geo'
import { useEffect, useMemo, useState } from 'react'
import { midnightLongitude, sunLatitude } from './sun'
import { useWorld } from './useWorld'
import { drawMap, HEIGHT, toPath, WIDTH, type World } from './worldMap'

/**
 * The world right now, with the night on it. A new daily starts when the line of
 * midnight reaches Greenwich, so the map shows the same as the countdown.
 */
export default function DayNight() {
  // If the map can't be loaded there is only sea. The countdown says it all anyway.
  const { world } = useWorld()
  const land = useMemo(() => world && drawMap(world, countriesOf(world)).shapes, [world])

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const midnight = midnightLongitude(now)
  // The night is the half of the Earth around the point opposite to the sun.
  const night = geoCircle().center([midnight, -sunLatitude(now)]).radius(90)()

  return (
    <svg className="day-night" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {land && (
        <g>
          {land.map(({ code, path, tint }) => (
            <path key={code ?? 'other'} className={`land ${tint ?? ''}`} d={path} />
          ))}
          <path className="night" d={toPath(night) ?? ''} />
          <path className="greenwich" d={meridian(0)} />
          <path className="midnight" d={meridian(midnight)} />
        </g>
      )}
    </svg>
  )
}

const meridian = (longitude: number) =>
  toPath({
    type: 'LineString',
    coordinates: [-90, 0, 90].map((latitude) => [longitude, latitude]),
  }) ?? ''

/** Every place that isn't drawn as a part of another one. */
function countriesOf(world: World) {
  const shapes = world.objects.places.geometries
  return new Set(shapes.filter((s) => s.id && !s.properties?.within).map((s) => s.id!))
}
