export default function Credits() {
  return (
    <>
      <h1>Credits</h1>

      <h2>Country data</h2>
      <p>
        Contains information from{' '}
        <a href="https://github.com/mledoze/countries">mledoze/countries</a>, which is
        made available here under the{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/">
          Open Database License (ODbL) 1.0
        </a>
        . We changed it: we keep our own list and categories. You can{' '}
        <a href="/api/places">download our version</a> under the same licence.
      </p>

      <h2>Flags</h2>
      <p>
        From <a href="https://github.com/lipis/flag-icons">flag-icons</a> by Panayiotis
        Lipiridis, under the <a href="/flags/LICENSE.txt">MIT licence</a>.
      </p>
    </>
  )
}
