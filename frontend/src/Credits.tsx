export default function Credits() {
  return (
    <div className="reading">
      <h1>Credits</h1>

      <section className="panel">
        <h2>Country data</h2>
        <p>
          Contains information from{' '}
          <a href="https://github.com/mledoze/countries">mledoze/countries</a>, which is
          made available here under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">
            Open Database License (ODbL) 1.0
          </a>
          . We changed it: we keep our own list and categories, and corrected some names and
          capitals. You can{' '}
          <a href="/api/places">download our version</a> under the same licence.
        </p>
      </section>

      <section className="panel">
        <h2>Flags</h2>
        <p>
          From <a href="https://github.com/lipis/flag-icons">flag-icons</a> by Panayiotis
          Lipiridis, under the <a href="/flags/LICENSE.txt">MIT licence</a>. The flags of Abkhazia,
          Northern Cyprus, Somaliland, South Ossetia and Transnistria are public domain
          files from <a href="https://commons.wikimedia.org">Wikimedia Commons</a>.
        </p>
      </section>

      <section className="panel">
        <h2>Map</h2>
        <p>
          Made with <a href="https://www.naturalearthdata.com">Natural Earth</a>, which is
          in the public domain. We changed some borders to follow the position of the
          United Nations.
        </p>
      </section>

      <section className="panel">
        <h2>Typefaces</h2>
        <p>
          <a href="https://github.com/RedHatOfficial/Overpass">Overpass</a> and{' '}
          <a href="https://github.com/indestructible-type/Besley">Besley</a>, both under the{' '}
          <a href="https://openfontlicense.org">SIL Open Font License 1.1</a>.
        </p>
      </section>
    </div>
  )
}
