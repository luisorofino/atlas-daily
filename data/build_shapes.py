"""Draw the outline of each place from Natural Earth. By hand: python3 data/build_shapes.py

Writes one SVG for each place in frontend/public/shapes, all the same size, and their
names in data/shapes.json. Run build.py afterwards, which puts the names in the list of
places. Needs Docker, like build_map.py, and the same input gives the same output.
"""

import hashlib
import json
import math
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from build_map import DISPUTED, MANUAL_FILE, PLACES_FILE, ROOT, UNITS
from build_map import download, mapshaper, shape

NAMES_FILE = ROOT / "data" / "shapes.json"
SHAPES_DIR = ROOT / "frontend" / "public" / "shapes"

SIZE = 1000  # the drawing is a square, in its own units
MARGIN = 20
DETAIL = 1.5  # bends smaller than this are straightened
SMALLEST = 3  # islands smaller than this are left out, unless there is nothing else
LINE = 4  # a thin border of the same colour, so that tiny islands don't vanish

# Pieces that this layer has apart. The key is GU_A3, or BRK_NAME for the last ones.
PIECES = UNITS | {
    "CNM": "CY",  # the UN zone and the British bases on Cyprus
    "ESB": "CY",
    "WSB": "CY",
    "SYU": "SY",  # the UN zone next to the Golan Heights
    "USG": "CU",  # Guantanamo
    "KNX": "KR",  # the two halves of the zone between the Koreas
    "KNZ": "KP",
}
# Places that nobody could recognise: islands so far apart that they are only dots...
DOTS = set("AS CK FM KI MH MP MV PF SC TA TK TO TV WF".split())
# ...or so small that the source only has a rough blob.
BLOBS = set("AC BL BQ-SA BQ-SE GI MC MF MS NR PN SM SX VA".split())

Point = tuple[float, float]
Ring = list[Point]


def code_of(unit: dict, known: set[str]) -> str:
    properties = unit["properties"]
    code = PIECES.get(properties["GU_A3"], properties["ISO_A2_EH"])
    return code if code in known else ""


def split(unit: dict, code: str) -> list[dict]:
    """The source draws some of our places together, far from each other."""
    if code not in ("BQ", "SH"):
        return [shape(code, unit["geometry"])]
    pieces = []
    for polygon in unit["geometry"]["coordinates"]:
        longitude, latitude = polygon[0][0]
        if code == "SH":
            part = "AC" if latitude > -10 else "SH" if latitude > -20 else "TA"
        elif longitude < -67:
            part = "BQ-BO"
        else:
            part = "BQ-SA" if latitude > 17.56 else "BQ-SE"
        pieces.append(shape(part, {"type": "Polygon", "coordinates": polygon}))
    return pieces


def outlines(known: set[str], within: dict[str, str]) -> dict[str, list[list[Ring]]]:
    """The polygons of each place, with the borders the UN uses."""
    with ThreadPoolExecutor() as pool:
        units, areas = pool.map(
            lambda layer: download(layer, "10m"), ["map_units", "disputed_areas"]
        )
    main = []
    for unit in units:
        code = unit["properties"]["ISO_A2_EH"]
        main += split(unit, code if code == "BQ" else code_of(unit, known))
    cut = [
        shape(DISPUTED[area["properties"]["BRK_NAME"]], area["geometry"])
        for area in areas
        if area["properties"]["BRK_NAME"] in DISPUTED
    ]
    # An unrecognised place has its own outline, and is also part of its country's.
    for piece in main + cut:
        code = piece["properties"]["code"]
        piece["properties"]["country"] = within.get(code, code)
    steps = """
        -i main.json cut.json combine-files
        -erase cut target=main
        -merge-layers target=main,cut name=places
        -filter code!=='' target=places
        -dissolve code + name=own target=places
        -dissolve country + name=whole target=places
        -rename-fields code=country target=whole
        -merge-layers target=own,whole name=all
        -o shapes.json format=geojson target=all
    """
    result = mapshaper({"main": main, "cut": cut}, steps, "shapes.json")
    found = {}  # the whole countries come last, and replace what they have of their own
    for feature in result["features"]:
        geometry = feature["geometry"]
        parts = geometry["coordinates"]
        if geometry["type"] == "Polygon":
            parts = [parts]
        found[feature["properties"]["code"]] = parts
    return found


def middle(points: Ring) -> tuple[float, float]:
    """The middle of some points on the globe, which also works across the date line."""
    x = y = z = 0.0
    for longitude, latitude in points:
        a, b = math.radians(longitude), math.radians(latitude)
        x += math.cos(b) * math.cos(a)
        y += math.cos(b) * math.sin(a)
        z += math.sin(b)
    return math.atan2(y, x), math.atan2(z, math.hypot(x, y))


def flatten(point: Point, center: tuple[float, float]) -> Point:
    """Lambert's projection around the centre: it keeps sizes, and shapes nearly so."""
    a, b = math.radians(point[0]) - center[0], math.radians(point[1])
    sin, cos = math.sin(center[1]), math.cos(center[1])
    k = math.sqrt(2 / max(1e-9, 1 + sin * math.sin(b) + cos * math.cos(b) * math.cos(a)))
    x = k * math.cos(b) * math.sin(a)
    y = k * (cos * math.sin(b) - sin * math.cos(b) * math.cos(a))
    return x, -y  # an SVG counts downwards


def size_of(ring: Ring) -> float:
    pairs = zip(ring, ring[1:] + ring[:1])
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in pairs)) / 2


def box(rings: list[Ring]) -> tuple[float, float, float, float]:
    xs = [x for ring in rings for x, _ in ring]
    ys = [y for ring in rings for _, y in ring]
    return min(xs), min(ys), max(xs), max(ys)


def main_parts(parts: list[list[Ring]]) -> list[list[Ring]]:
    """Leave out what is far from the rest, such as Hawaii or the Canary Islands."""
    parts = sorted(parts, key=lambda part: -size_of(part[0]))
    sizes = [size_of(part[0]) for part in parts]
    if sizes[0] < 0.4 * sum(sizes):
        return parts  # a group of islands: all of them make the shape
    kept, waiting = [parts[0]], list(zip(parts[1:], sizes[1:]))
    points = parts[0][0][:: 1 + len(parts[0][0]) // 300]
    changed = True
    while changed:
        changed = False
        left, top, right, bottom = box([part[0] for part in kept])
        near = 0.12 * math.hypot(right - left, bottom - top)
        still = []
        for part, size in waiting:
            some = part[0][:: 1 + len(part[0]) // 12]
            gap = min(math.dist(a, b) for a in some for b in points)
            if gap < near or size > 0.15 * sizes[0]:
                kept.append(part)
                points += some
                changed = True
            else:
                still.append((part, size))
        waiting = still
    return kept


def straighten(ring: Ring) -> Ring:
    """Douglas and Peucker's method: keep only the points that matter at this size."""
    if len(ring) < 5:
        return ring
    far = max(range(len(ring)), key=lambda i: math.dist(ring[0], ring[i]))
    keep, stack = {0, far, len(ring) - 1}, [(0, far), (far, len(ring) - 1)]
    while stack:
        start, end = stack.pop()
        (ax, ay), (bx, by) = ring[start], ring[end]
        length = math.dist(ring[start], ring[end])
        worst, where = 0.0, 0
        for i in range(start + 1, end):
            x, y = ring[i]
            if length:
                off = abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length
            else:
                off = math.dist(ring[i], ring[start])
            if off > worst:
                worst, where = off, i
        if worst > DETAIL:
            keep.add(where)
            stack += [(start, where), (where, end)]
    return [ring[i] for i in sorted(keep)]


def draw(parts: list[list[Ring]]) -> str:
    """An SVG of the place, as big as fits in the square."""
    center = middle(max((part[0] for part in parts), key=len))
    # Twice: what is left after leaving out the far parts has another middle.
    for _ in range(2):
        flat = [[[flatten(p, center) for p in ring] for ring in part] for part in parts]
        chosen = main_parts(flat)
        kept = [part for part, drawn in zip(parts, flat) if drawn in chosen]
        center = middle([point for part in kept for point in part[0]])
    left, top, right, bottom = box([part[0] for part in chosen])
    scale = (SIZE - 2 * MARGIN) / max(right - left, bottom - top)
    x0 = SIZE / 2 - scale * (left + right) / 2
    y0 = SIZE / 2 - scale * (top + bottom) / 2

    path, alone = "", len(chosen) == 1
    for part in chosen:
        for ring in part:
            ring = [(x0 + scale * x, y0 + scale * y) for x, y in ring]
            a, b, c, d = box([ring])
            if not alone and max(c - a, d - b) < SMALLEST:
                continue
            points = [f"{x:.0f} {y:.0f}" for x, y in straighten(ring)[:-1]]
            if len(points) > 2:
                path += "M" + "L".join(points) + "Z"
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}">'
        f'<path stroke="#000" stroke-width="{LINE}" stroke-linejoin="round" d="{path}"/>'
        "</svg>\n"
    )


def main() -> None:
    known = {place["code"] for place in json.loads(PLACES_FILE.read_text("utf-8"))}
    manual = tomllib.loads(MANUAL_FILE.read_text("utf-8"))
    within = {code: e["within"] for code, e in manual.items() if "within" in e}
    found = outlines(known, within)
    if missing := known - found.keys():
        sys.exit(f"No outline for {sorted(missing)}")

    svgs = {code: draw(found[code]) for code in sorted(known - DOTS - BLOBS)}
    # Named after the content, so that the address doesn't give the answer away.
    names = {c: hashlib.sha256(svg.encode()).hexdigest()[:12] for c, svg in svgs.items()}
    SHAPES_DIR.mkdir(parents=True, exist_ok=True)
    for old in SHAPES_DIR.glob("*.svg"):
        old.unlink()
    for code, svg in svgs.items():
        Path(SHAPES_DIR, f"{names[code]}.svg").write_text(svg, encoding="utf-8")
    NAMES_FILE.write_text(json.dumps(names, indent=1) + "\n", encoding="utf-8")
    print(f"Drew {len(svgs)} outlines, {sum(map(len, svgs.values())) // 1024} KB")


if __name__ == "__main__":
    main()
