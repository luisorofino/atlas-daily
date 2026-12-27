"""Save the World Bank's population figures to data/population.json.

Run by hand, about once a year: python3 data/fetch_population.py 2025
The World Bank corrects its figures without keeping the old ones, so we keep the answer
in the repository. That way data/build.py always gives the same files.
"""

import json
import sys
import urllib.request
from pathlib import Path

FILE = Path(__file__).resolve().parent / "population.json"
URL = (
    "https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL"
    "?format=json&per_page=500&date={}"
)


def main() -> None:
    year = int(sys.argv[1])
    with urllib.request.urlopen(URL.format(year), timeout=30) as response:
        about, rows = json.load(response)
    if about["pages"] != 1:
        sys.exit("The answer has several pages: raise per_page")
    # By three-letter code. It also has groups of countries, which build.py ignores.
    people = {row["countryiso3code"]: row["value"] for row in rows if row["value"]}
    people.pop("", None)
    data = {"source": URL.format(year), "year": year, "people": dict(sorted(people.items()))}
    FILE.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {len(people)} figures for {year}")


if __name__ == "__main__":
    main()
