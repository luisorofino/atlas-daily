import { useState } from 'react'
import { groupPlaces } from './groupPlaces'
import { texts } from './languages'
import Option from './Option'
import type { Place } from './usePlaces'

// Splits letters from their accents and drops the accents, so "sao" matches "São".
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function PlacePicker({
  places,
  picked,
  onChange,
  detail = () => '',
}: {
  places: Place[]
  picked: string[]
  onChange: (picked: string[]) => void
  // Shown after the name, and found too, such as the capitals.
  detail?: (place: Place) => string
}) {
  const t = texts().setup
  const [filter, setFilter] = useState('')
  const wanted = plain(filter.trim())
  const shown = places.filter((place) => plain(`${place.name} ${detail(place)}`).includes(wanted))

  return (
    <fieldset>
      <legend>{t.places}</legend>
      <div className="picker-tools">
        <label>
          {t.find}{' '}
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
          {t.selectAll}
        </button>
        <button type="button" onClick={() => onChange([])}>
          {t.clear}
        </button>
      </div>

      {shown.length === 0 && <p>{t.noMatch}</p>}
      {groupPlaces(shown)
        .filter((group) => group.places.length > 0)
        .map((group) => (
          <fieldset key={group.id}>
            <legend>{group.title}</legend>
            <ul className="picker-list">
              {group.places.map((place) => (
                <li key={place.code}>
                  <Option
                    type="checkbox"
                    checked={picked.includes(place.code)}
                    onChange={(checked) =>
                      onChange(
                        checked
                          ? [...picked, place.code]
                          : picked.filter((code) => code !== place.code),
                      )
                    }
                  >
                    <img src={`/flags/${place.flag}.svg`} alt="" loading="lazy" />
                    <span>
                      {place.name} <small className="count">{detail(place)}</small>
                    </span>
                  </Option>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
    </fieldset>
  )
}
