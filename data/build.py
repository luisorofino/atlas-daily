"""Build the committed data files from the sources.

Run by hand from anywhere: python3 data/build.py. The app never runs this, so it
never depends on the sources being online. Standard library only.
"""

import hashlib
import json
import re
import sys
import time
import tomllib
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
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
MANUAL_FILE = ROOT / "data" / "places.toml"
POPULATION_FILE = ROOT / "data" / "population.json"  # see fetch_population.py
FIGURES_FILE = ROOT / "data" / "figures.toml"
SHAPES_FILE = ROOT / "data" / "shapes.json"  # see build_shapes.py
SIMILAR_FILE = ROOT / "data" / "similar.toml"
SPELLING_FILE = ROOT / "data" / "spelling.toml"
LANGUAGES_DIR = ROOT / "data" / "languages"
MANUAL_FLAGS_DIR = ROOT / "data" / "flags"
PLACES_FILE = ROOT / "backend" / "data" / "places.json"
NAMES_DIR = ROOT / "backend" / "data" / "names"  # one file per language
# Where files that both need go. The backend and the frontend are built separately, and
# neither sees the folder of the other.
SHARED_DIRS = [ROOT / "backend" / "data", ROOT / "frontend" / "src"]
# Only the games use it, and they run in the browser.
BORDERS_FILE = ROOT / "frontend" / "src" / "borders.json"
MAP_FILE = ROOT / "frontend" / "public" / "map" / "world.json"  # see build_map.py
FLAGS_DIR = ROOT / "frontend" / "public" / "flags"

# What describes a place, in the order it is written to the file.
FIELDS = ["name", "category", "region", "subregion", "capitals"]
# Other answers to accept when the player types.
SHORTCUTS = ["name_shortcuts", "capital_shortcuts"]
# What is different in each language. The rest is the same for all of them.
WORDS = ["name", "capitals", *SHORTCUTS]
FIGURES = ["population", "population_year", "area"]
OPTIONAL_FIELDS = {"ask_capital_daily", "flag", "within", "marker", *SHORTCUTS}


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


def from_source(country: dict) -> dict:
    return {
        "name": country["name"]["common"],
        "region": country["region"],
        "subregion": country["subregion"],
        "capitals": country["capital"],
    }


def build_places(countries: list[dict], manual: dict[str, dict]) -> list[dict]:
    """The source's sovereign states, then the hand-written changes and additions."""
    known = {c["cca2"]: from_source(c) for c in countries}
    places = {
        c["cca2"]: known[c["cca2"]] | {"category": "sovereign"}
        for c in sovereign_states(countries)
    }
    for code, entry in manual.items():
        if not entry.get("source"):
            sys.exit(f"{code} in places.toml needs a source")
        changes = {key: value for key, value in entry.items() if key != "source"}
        if unknown := changes.keys() - set(FIELDS) - OPTIONAL_FIELDS:
            sys.exit(f"{code} in places.toml has unknown fields: {sorted(unknown)}")
        places[code] = places.get(code, known.get(code, {})) | changes
        if missing := set(FIELDS) - places[code].keys():
            sys.exit(f"{code} in places.toml is missing: {sorted(missing)}")
    return [finish_place(code, places[code]) for code in sorted(places)]


def finish_place(code: str, place: dict) -> dict:
    sovereign = place["category"] == "sovereign"
    return (
        {"code": code}
        | {field: place[field] for field in FIELDS}
        | {field: place.get(field, []) for field in SHORTCUTS}
        | {
            "ask_capital_daily": sovereign and place.get("ask_capital_daily", True),
            # The file to use. main() replaces it with the id of its content.
            "flag": place.get("flag", code.lower()),
        }
    )


def add_figures(
    places: list[dict], countries: list[dict], census: dict, manual: dict[str, dict]
) -> None:
    """Add how many people live in each place, in which year, and its size in km2."""
    known = {c["cca2"]: c for c in countries}
    if unknown := manual.keys() - {place["code"] for place in places}:
        sys.exit(f"figures.toml has unknown codes: {sorted(unknown)}")
    for place in places:
        code = place["code"]
        entry = manual.get(code, {})
        if entry and not entry.get("source"):
            sys.exit(f"{code} in figures.toml needs a source")
        if unknown := entry.keys() - {*FIGURES, "source"}:
            sys.exit(f"{code} in figures.toml has unknown fields: {sorted(unknown)}")
        if ("population" in entry) != ("population_year" in entry):
            sys.exit(f"{code} in figures.toml needs a population with its year")
        country = known.get(code, {})
        figures = {
            "population": census["people"].get(country.get("cca3")),
            "population_year": census["year"],
            "area": country.get("area"),
        } | {field: entry[field] for field in FIGURES if field in entry}
        if not figures["population"] or not (figures["area"] or 0) > 0:
            sys.exit(f"{code} needs a population and an area in figures.toml")
        place |= figures


def gives_answer_away(place: dict) -> bool:
    """True if the name contains a capital or the other way round, as in Kuwait City."""

    def plain(text: str) -> str:  # lower case, without accents or hyphens
        text = unicodedata.normalize("NFKD", text).replace("-", " ")
        return "".join(c for c in text if not unicodedata.combining(c)).lower()

    name = plain(place["name"])
    capitals = [plain(capital) for capital in place["capitals"]]
    return any(name in capital or capital in name for capital in capitals)


def translate(places: list[dict], countries: list[dict], words: dict) -> list[dict]:
    """The places with the names of another language, from a file in data/languages."""
    if not words.get("source"):
        sys.exit("Every language file needs a source")
    from_source = {
        c["cca2"]: c["translations"].get(words["code_in_source"], {}).get("common")
        for c in countries
    }
    capitals, changes = words["capitals"], words["places"]
    in_use = {capital for place in places for capital in place["capitals"]}
    if unknown := capitals.keys() - in_use:
        sys.exit(f"These capitals aren't in the English list: {sorted(unknown)}")
    if unknown := changes.keys() - {place["code"] for place in places}:
        sys.exit(f"The language file has unknown codes: {sorted(unknown)}")

    translated = []
    for place in places:
        code = place["code"]
        entry = {"name": from_source.get(code)} | changes.get(code, {})
        if unknown := entry.keys() - set(WORDS) - {"source"}:
            sys.exit(f"{code} has unknown fields: {sorted(unknown)}")
        if not entry["name"]:
            sys.exit(f"{code} needs a name in the language file")
        translated.append(
            {
                "code": code,
                "name": entry["name"],
                # A capital that isn't in the file is written as in English.
                "capitals": [capitals.get(name, name) for name in place["capitals"]],
                "name_shortcuts": entry.get("name_shortcuts", []),
                "capital_shortcuts": entry.get("capital_shortcuts", []),
            }
        )
    return translated


def answer_key(text: str) -> str:
    """What is left of a typed answer when spaces, accents and so on don't matter."""
    text = unicodedata.normalize("NFD", text.replace("&", " and ").lower())
    letters = "".join(c for c in text if c.isalnum())  # drops the accents too
    return re.sub("^saint", "st", re.sub("^the", "", letters))


def check_shortcuts(places: list[dict]) -> None:
    """Stop if a name could mean two places, or a shortcut belongs to no capital."""
    owners = {answer_key(place["name"]): place["code"] for place in places}
    if len(owners) != len(places):
        repeated = {p["name"] for p in places if owners[answer_key(p["name"])] != p["code"]}
        sys.exit(f"Two places have the same name: {sorted(repeated)}")
    for place in places:
        code = place["code"]
        for shortcut in place["name_shortcuts"]:
            owner = owners.setdefault(answer_key(shortcut), code)
            if owner != code:
                sys.exit(f'"{shortcut}" could mean both {owner} and {code}')
        if place["capital_shortcuts"] and not place["capitals"]:
            sys.exit(f"{code} has capital_shortcuts but no capital")


def check_similar(similar: dict[str, list[list[str]]], codes: list[str]) -> None:
    for name, groups in similar.items():
        if unknown := {code for group in groups for code in group} - set(codes):
            sys.exit(f"{name} in similar.toml has unknown codes: {sorted(unknown)}")


# Real borders that can't be seen on our map: they are too short (150 metres on the
# Zambezi, and Ceuta and Melilla).
NOT_ON_MAP = {("BW", "ZM"), ("ES", "MA")}

# Real borders that don't count in the games, although the map shows them. Russia only
# touches Poland and Lithuania at Kaliningrad, far from the rest of it. The owner of the
# project decided this.
NOT_COUNTED = {("LT", "RU"), ("PL", "RU")}


def find_borders(
    countries: list[dict], codes: list[str], within: dict[str, str]
) -> dict[str, list[str]]:
    """The places of our list that share a land border, by code.

    The games only have the 195 countries, and there the map draws an unrecognised place
    as part of the country in `within`. So that country also gets its borders: Serbia
    borders Albania, through Kosovo.
    """
    two_letters = {c["cca3"]: c["cca2"] for c in countries}
    borders = {}
    for country in countries:
        others = {two_letters[code] for code in country["borders"]} & set(codes)
        if country["cca2"] in codes and others:
            borders[country["cca2"]] = sorted(others)
    for part, whole in within.items():
        for other in borders.get(part, []):
            if other != whole:
                borders[whole] = sorted({*borders[whole], other})
                borders[other] = sorted({*borders[other], whole})
    for code, others in borders.items():
        if one_way := [other for other in others if code not in borders.get(other, [])]:
            sys.exit(f"{code} borders {one_way}, but not the other way round")
    for one, other in NOT_COUNTED:
        borders[one].remove(other)
        borders[other].remove(one)
    return dict(sorted(borders.items()))


def check_borders(borders: dict, sovereign: set[str], within: dict[str, str]) -> None:
    """Stop if the games would say something else than what their map shows."""

    def arcs(shape: object) -> set[int]:  # a border is a line that two shapes share
        if isinstance(shape, int):
            return {shape if shape >= 0 else ~shape}
        return {arc for part in shape for arc in arcs(part)}

    owners: dict[int, set[str]] = {}
    world = json.loads(MAP_FILE.read_text(encoding="utf-8"))
    for shape in world["objects"]["places"]["geometries"]:
        code = shape.get("id")
        code = code if code in sovereign else within.get(code)
        for arc in arcs(shape.get("arcs", [])) if code else ():
            owners.setdefault(arc, set()).add(code)
    drawn = {(a, b) for codes in owners.values() for a in codes for b in codes if a < b}
    listed = {(a, b) for a in borders for b in borders[a] if a < b and {a, b} <= sovereign}
    if wrong := (drawn - NOT_COUNTED) ^ (listed - NOT_ON_MAP):
        sys.exit(f"The map and the borders don't agree about {sorted(wrong)}")


def write_json(file: Path, data: object) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    file.write_bytes(text.encode("utf-8"))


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


def read_flag(place: dict) -> str:
    by_hand = MANUAL_FLAGS_DIR / f"{place['code']}.svg"
    if by_hand.exists():
        return by_hand.read_text(encoding="utf-8")
    return download(FLAG_URL.format(place["flag"]))


def flag_id(svg: str) -> str:
    # Named after the content: the URL doesn't give the answer away, the file can
    # be cached forever, and places with identical flags automatically share an id.
    return hashlib.sha256(svg.encode("utf-8")).hexdigest()[:12]


def main() -> None:
    manual = tomllib.loads(MANUAL_FILE.read_text(encoding="utf-8"))
    countries = json.loads(download(COUNTRIES_URL))
    places = build_places(countries, manual)
    add_figures(
        places,
        countries,
        json.loads(POPULATION_FILE.read_text(encoding="utf-8")),
        tomllib.loads(FIGURES_FILE.read_text(encoding="utf-8")),
    )
    names = {"en": places}
    for file in sorted(LANGUAGES_DIR.glob("*.toml")):
        words = tomllib.loads(file.read_text(encoding="utf-8"))
        names[file.stem] = translate(places, countries, words)
    for translated in names.values():
        check_shortcuts(translated)
    codes = [place["code"] for place in places]
    similar = tomllib.loads(SIMILAR_FILE.read_text(encoding="utf-8"))
    check_similar(similar, codes)
    spelling = tomllib.loads(SPELLING_FILE.read_text(encoding="utf-8"))
    if spelling.keys() != names.keys():
        sys.exit(f"spelling.toml needs exactly these languages: {sorted(names)}")

    within = {code: e["within"] for code, e in manual.items() if "within" in e}
    borders = find_borders(countries, codes, within)
    sovereign = {place["code"] for place in places if place["category"] == "sovereign"}
    check_borders(borders, sovereign, within)

    with ThreadPoolExecutor(max_workers=8) as pool:
        svgs = pool.map(read_flag, places)
        cleaned = [clean_svg(svg, code) for code, svg in zip(codes, svgs, strict=True)]
    for place, svg in zip(places, cleaned, strict=True):
        place["flag"] = flag_id(svg)

    # Some territories use the flag of their country, as Réunion does with France's.
    # Only the country is asked about, or the question would have two right answers.
    uses = Counter(place["flag"] for place in places)
    for place in places:
        shared = uses[place["flag"]] > 1
        place["ask_flag"] = place["category"] == "sovereign" or not shared

    # The file name of the outline. Some tiny places have none.
    shapes = json.loads(SHAPES_FILE.read_text(encoding="utf-8"))
    for place in places:
        place["shape"] = shapes.get(place["code"])

    flags = {flag_id(svg): svg for svg in cleaned}
    asked = [place["flag"] for place in places if place["ask_flag"]]
    if len(asked) != len(set(asked)):
        sys.exit("Two sovereign states have the same flag file")

    # Everything is checked, so now write. Only *.svg files are removed, which
    # keeps the licence file in the same folder.
    FLAGS_DIR.mkdir(parents=True, exist_ok=True)
    for old in FLAGS_DIR.glob("*.svg"):
        if old.stem not in flags:
            old.unlink()
    for name, svg in flags.items():
        (FLAGS_DIR / f"{name}.svg").write_bytes(svg.encode("utf-8"))

    for language, translated in names.items():
        words = {
            place["code"]: {field: place[field] for field in WORDS}
            # The name can give the capital away in one language and not in another, as
            # Argel (Algiers) does in Argelia (Algeria).
            | {"ask_capital": bool(place["capitals"]) and not gives_answer_away(place)}
            for place in translated
        }
        write_json(NAMES_DIR / f"{language}.json", words)
    facts = [{k: v for k, v in p.items() if k not in WORDS} for p in places]
    write_json(PLACES_FILE, facts)
    for folder in SHARED_DIRS:
        write_json(folder / "similar.json", similar)
        write_json(folder / "spelling.json", spelling)
    write_json(BORDERS_FILE, borders)
    print(f"Wrote {len(places)} places, {len(flags)} flags and names in {list(names)}")


if __name__ == "__main__":
    main()
