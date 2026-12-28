import type { ReactNode } from 'react'

// Drawn on a square of 24 by 24, with lines that take the colour of the text around them.
const icons = {
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
  // The sign for a capital on a map: a star in a circle.
  bars: <path d="M4 20h16M6 20V11h4v9M14 20V4h4v16" />,
  capital: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path
        className="solid"
        d="m12 6.8 1.5 3.4 3.7.4-2.8 2.4.8 3.6-3.2-1.9-3.2 1.9.8-3.6-2.8-2.4 3.7-.4z"
      />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path className="solid" d="m16 8-2.4 5.6L8 16l2.4-5.6z" />
    </>
  ),
  // The sun on the horizon.
  day: (
    <>
      <path d="M7 17a5 5 0 0 1 10 0M3 17h18M7 21h10" />
      <path d="M12 5V8M4.9 9.9 6.7 11.7M19.1 9.9 17.3 11.7" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="8.5" cy="8.5" r="0.75" />
      <circle cx="15.5" cy="8.5" r="0.75" />
      <circle cx="12" cy="12" r="0.75" />
      <circle cx="8.5" cy="15.5" r="0.75" />
      <circle cx="15.5" cy="15.5" r="0.75" />
    </>
  ),
  flag: <path d="M5 21V4c4-2.5 8 2.5 14 0v10c-6 2.5-10-2.5-14 0" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />
    </>
  ),
  hidden: (
    <>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6" />
      <path d="m4 20 16-16" />
    </>
  ),
  list: <path d="m3 6 1.5 1.5L7 4.5M3 13l1.5 1.5L7 11.5M3 20l1.5 1.5L7 18.5M11 6h10M11 13h10M11 20h10" />,
  map: <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  once: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 9 2.5-1.5v9" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21.5c-4.5-5-6.5-8.3-6.5-11.3a6.5 6.5 0 0 1 13 0c0 3-2 6.3-6.5 11.3z" />
      <circle className="solid" cx="12" cy="10" r="1.8" />
    </>
  ),
  // The outline of a country.
  route: (
    <>
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5.5 5.5" />
    </>
  ),
  shape: <path d="m4 8 4-4 4 2 5-2 3 5-2 3 1 5-5 3-3-2-4 2-3-5 2-3z" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof icons

/** Decoration only: the text next to it says the same, so screen readers skip it. */
export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}
