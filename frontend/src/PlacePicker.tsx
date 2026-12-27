import { useState } from 'react'
import { groupPlaces } from './groupPlaces'
import type { Place } from './usePlaces'

// Splits letters from their accents and drops the accents, so "sao" matches "São".
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function PlacePicker({
  places,
  picked,
  onChange,
}: {
  places: Place[]
  picked: string[]
  onChange: (picked: string[]) => void
}) {
  const [filter, setFilter] = useState('')
  const wanted = plain(filter.trim())
  const shown = places.filter((place) => plain(place.name).includes(wanted))

  return (
    <fieldset>
      <legend>Places</legend>
      <div className="picker-tools">
        <label>
          Find a place{' '}
          <input
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() =>
            onChange([...new Set([...picked, ...shown.map((place) => place.code)])])
          }
        >
          Select all shown
        </button>
        <button type="button" onClick={() => onChange([])}>
          Clear
        </button>
      </div>

      {shown.length === 0 && <p>No place matches.</p>}
      {groupPlaces(shown)
        .filter((group) => group.places.length > 0)
        .map((group) => (
          <fieldset key={group.title}>
            <legend>{group.title}</legend>
            <ul className="picker-list">
              {group.places.map((place) => (
                <li key={place.code}>
                  <label className="option">
                    <input
                      type="checkbox"
                      checked={picked.includes(place.code)}
                      onChange={(event) =>
                        onChange(
                          event.target.checked
                            ? [...picked, place.code]
                            : picked.filter((code) => code !== place.code),
                        )
                      }
                    />
                    <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
                    {place.name}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
    </fieldset>
  )
}
