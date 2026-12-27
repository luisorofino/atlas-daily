"""Build the committed data files from the sources.

Run by hand from anywhere: python3 data/build.py. The app never runs this, so it
never depends on the sources being online. Standard library only.
"""

import hashlib
import json
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# Pinned commits: the same input always gives the same files. To update the
# data, change these, run the script and review the diff.
COUNTRIES_COMMIT = "56dd5860118b8cdb1110a133bd0481e8ab72a194"  # mledoze/countries
FLAGS_COMMIT = "800b69b1fdc022f14592d15ee4335d1db3b0f723"  # lipis/flag-icons

RAW = "https://raw.githubusercontent.com"
COUNTRIES_URL = f"{RAW}/mledoze/countries/{COUNTRIES_COMMIT}/countries.json"
FLAG_URL = f"{RAW}/lipis/flag-icons/{FLAGS_COMMIT}/flags/4x3/{{}}.svg"

ROOT = Path(__file__).resolve().parent.parent
PLACES_FILE = ROOT / "backend" / "data" / "places.json"
FLAGS_DIR = ROOT / "frontend" / "public" / "flags"


def download(url: str, attempts: int = 3) -> str:
    for attempt in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(url, timeout=20) as response:
                return response.read().decode("utf-8")
        except OSError as error:  # network errors and timeouts
            if attempt == attempts:
                sys.exit(f"Could not download {url}: {error}")
            time.sleep(attempt)


def sovereign_states(countries: list[dict]) -> list[dict]:
    """UN members and the two observers, Vatican City and Palestine."""
    # The source wrongly marks Vatican City (VA) as a UN member: it is an
    # observer. It belongs on our list either way, so only Palestine is added.
    states = [c for c in countries if c["unMember"] or c["cca2"] == "PS"]
    if len(states) != 195:
        sys.exit(f"Expected 195 sovereign states, found {len(states)}")
    return states


def check_safe(svg: str, code: str) -> None:
    """Refuse an SVG that could run code or load something from elsewhere."""
    problems = []
    if "<!" in svg or "<?" in svg or "@import" in svg:
        problems.append("declaration or @import")
    for element in ET.fromstring(svg).iter():
        if element.tag.split("}")[-1] == "script":
            problems.append("script element")
        for name, value in element.attrib.items():
            name = name.split("}")[-1]  # drop the namespace
            if name.startswith("on"):
                problems.append(f"{name} attribute")
            if name == "href" and not value.startswith("#"):
                problems.append(f"external link {value[:40]}")
        for value in [*element.attrib.values(), element.text or ""]:
            if re.search(r"url\((?!#)", value):
                problems.append("external url()")
    if problems:
        sys.exit(f"Unsafe flag {code}: {', '.join(problems)}")


def clean_svg(svg: str, code: str) -> str:
    """Remove the country code, which the source puts in ids."""
    check_safe(svg, code)
    svg = re.sub(r' id="flag-icons-[^"]*"', "", svg, count=1)
    # Rename the remaining ids to id0, id1... and every reference to match.
    # A reference to an id that doesn't exist stops the script with a KeyError.
    ids = dict.fromkeys(re.findall(r'\sid="([^"]*)"', svg))
    new_ids = {old: f"id{number}" for number, old in enumerate(ids)}
    return re.sub(
        r'(\sid="|href="#|url\(#)([^")]*)',
        lambda match: match[1] + new_ids[match[2]],
        svg,
    )


def flag_id(svg: str) -> str:
    # Named after the content: the URL doesn't give the answer away, the file can
    # be cached forever, and places with identical flags automatically share an id.
    return hashlib.sha256(svg.encode("utf-8")).hexdigest()[:12]


def main() -> None:
    states = sovereign_states(json.loads(download(COUNTRIES_URL)))
    states.sort(key=lambda c: c["cca2"])
    codes = [c["cca2"] for c in states]

    with ThreadPoolExecutor(max_workers=8) as pool:
        svgs = pool.map(lambda code: download(FLAG_URL.format(code.lower())), codes)
        cleaned = [clean_svg(svg, code) for code, svg in zip(codes, svgs, strict=True)]

    places = [
        {
            "code": country["cca2"],
            "name": country["name"]["common"],
            "category": "sovereign",
            "region": country["region"],
            "subregion": country["subregion"],
            "flag": flag_id(svg),
        }
        for country, svg in zip(states, cleaned, strict=True)
    ]
    flags = {flag_id(svg): svg for svg in cleaned}
    if len(flags) != len(places):
        sys.exit("Two sovereign states have the same flag file")

    # Everything is checked, so now write. Only *.svg files are removed, which
    # keeps the licence file in the same folder.
    FLAGS_DIR.mkdir(parents=True, exist_ok=True)
    for old in FLAGS_DIR.glob("*.svg"):
        if old.stem not in flags:
            old.unlink()
    for name, svg in flags.items():
        (FLAGS_DIR / f"{name}.svg").write_bytes(svg.encode("utf-8"))

    PLACES_FILE.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(places, indent=2, ensure_ascii=False) + "\n"
    PLACES_FILE.write_bytes(text.encode("utf-8"))
    print(f"Wrote {len(places)} places and {len(flags)} flags")


if __name__ == "__main__":
    main()
