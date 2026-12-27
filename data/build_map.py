"""Build the map file from Natural Earth. Run after build.py: python3 data/build_map.py

Needs Docker, because mapshaper does the cutting and joining of shapes. Like
build.py, this is only run by hand, and the same input gives the same output.
"""

import json
import subprocess
import sys
import tempfile
import tomllib
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

COMMIT = "ca96624a56bd078437bca8184e78163e5039ad19"  # nvkelso/natural-earth-vector
URL = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{COMMIT}"
MAPSHAPER = "mapshaper@0.8.36"

ROOT = Path(__file__).resolve().parent.parent
MANUAL_FILE = ROOT / "data" / "places.toml"
PLACES_FILE = ROOT / "backend" / "data" / "places.json"
MAP_FILE = ROOT / "frontend" / "public" / "map" / "world.json"

# Places smaller than this get a marker, because they are hard to click.
SMALL_KM2 = 7_000

# Natural Earth shows who controls the land. We follow the UN position, so these
# pieces are cut out of one country and given to another place.
# The key is BRK_NAME in the disputed areas layer.
DISPUTED = {
    "Crimea": "UA",
    "W. Sahara": "EH",
    "Golan Heights": "SY",
    # Breakaway areas that the main layer doesn't separate.
    "Abkhazia": "XAB",
    "South Ossetia": "XSO",
    "Transnistria": "XTR",
}
# Units without a standard code. The key is GU_A3 in the main layer.
UNITS = {"CYN": "XNC", "SOL": "XSL"}


def download(layer: str, scale: str = "50m") -> list[dict]:
    url = f"{URL}/geojson/ne_{scale}_admin_0_{layer}.geojson"
    with urllib.request.urlopen(url, timeout=60) as response:
        features = json.load(response)["features"]
    for feature in features:  # some layers write the names in lower case
        properties = feature["properties"]
        feature["properties"] = {k.upper(): v for k, v in properties.items()}
    return features


def shape(code: str, geometry: dict) -> dict:
    return {"type": "Feature", "properties": {"code": code}, "geometry": geometry}


def split_dutch_islands(geometry: dict) -> list[dict]:
    """The source draws Bonaire, Saba and Sint Eustatius as one place."""
    shapes = []
    for polygon in geometry["coordinates"]:
        longitude, latitude = polygon[0][0]
        if longitude < -67:
            code = "BQ-BO"
        else:
            code = "BQ-SA" if latitude > 17.56 else "BQ-SE"
        shapes.append(shape(code, {"type": "Polygon", "coordinates": polygon}))
    return shapes


def main_shapes(units: list[dict], known: set[str]) -> list[dict]:
    shapes = []
    for unit in units:
        properties = unit["properties"]
        code = UNITS.get(properties["GU_A3"], properties["ISO_A2_EH"])
        if code == "BQ":
            shapes += split_dutch_islands(unit["geometry"])
        else:
            # Land that isn't on our list, such as Antarctica, is drawn without a code.
            shapes.append(shape(code if code in known else "", unit["geometry"]))
    return shapes


def mapshaper(layers: dict[str, list[dict]], steps: str, output: str) -> dict:
    """Run mapshaper in Docker, with each layer in a file, and read what it writes."""
    with tempfile.TemporaryDirectory() as folder:
        for name, features in layers.items():
            collection = {"type": "FeatureCollection", "features": features}
            Path(folder, f"{name}.json").write_text(json.dumps(collection))
        command = ["docker", "run", "--rm", "--user", "1000", "-e", "HOME=/tmp"]
        command += ["-v", f"{folder}:/work", "-w", "/work", "node:22-slim"]
        command += ["npx", "--yes", MAPSHAPER]
        arguments = [part.replace("\0", " ") for part in split_steps(steps)]
        subprocess.run(command + arguments, check=True)
        return json.loads(Path(folder, output).read_text())


def run_mapshaper(main: list[dict], disputed: list[dict], points: list[dict]) -> dict:
    steps = f"""
        -i main.json cut.json extra.json combine-files
        -erase cut target=main
        -merge-layers target=main,cut name=places
        -dissolve code target=places
        -simplify 50% keep-shapes target=places
        -clean target=places
        -each km2=this.area/1e6 target=places
        -filter code!==''&&km2<{SMALL_KM2} + name=markers target=places
        -points inner target=markers
        -merge-layers target=markers,extra name=markers force
        -each id=code,delete\\ code,delete\\ km2 target=places,markers
        -o world.json format=topojson target=places,markers id-field=id
           quantization=100000
    """
    layers = {"main": main, "cut": disputed, "extra": points}
    return mapshaper(layers, steps, "world.json")


def split_steps(steps: str) -> list[str]:
    return steps.replace("\\ ", "\0").split()


def main() -> None:
    places = {p["code"]: p for p in json.loads(PLACES_FILE.read_text(encoding="utf-8"))}
    manual = tomllib.loads(MANUAL_FILE.read_text(encoding="utf-8"))
    with ThreadPoolExecutor() as pool:
        units, areas = pool.map(download, ["map_units", "breakaway_disputed_areas"])

    disputed = [
        shape(DISPUTED[area["properties"]["BRK_NAME"]], area["geometry"])
        for area in areas
        if area["properties"]["BRK_NAME"] in DISPUTED
    ]
    if len(disputed) != len(DISPUTED):
        sys.exit("Some disputed areas were not found in the source")
    points = [
        shape(code, {"type": "Point", "coordinates": entry["marker"]})
        for code, entry in manual.items()
        if "marker" in entry
    ]
    world = run_mapshaper(main_shapes(units, set(places)), disputed, points)

    drawn = set()
    for layer in world["objects"].values():
        for geometry in layer["geometries"]:
            geometry.pop("properties", None)
            code = geometry.get("id")
            if not code:
                geometry.pop("id", None)
                continue
            drawn.add(code)
            if within := manual.get(code, {}).get("within"):
                geometry["properties"] = {"within": within}
    if missing := places.keys() - drawn:
        sys.exit(f"Not on the map, add a marker in places.toml: {sorted(missing)}")

    MAP_FILE.parent.mkdir(parents=True, exist_ok=True)
    MAP_FILE.write_text(json.dumps(world, separators=(",", ":")) + "\n")
    markers = len(world["objects"]["markers"]["geometries"])
    print(f"Wrote {len(drawn)} places, {markers} with a marker")


if __name__ == "__main__":
    main()
