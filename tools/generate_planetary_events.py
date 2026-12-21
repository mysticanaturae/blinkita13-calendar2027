#!/usr/bin/env python3
"""Generate verified geocentric constellation ingresses for BLINKITA 13.

Requirements: Python 3.10+ (standard library only).
Run from the repository root:
    python tools/generate_planetary_events.py

The script queries JPL Horizons for geocentric apparent RA/Dec, classifies each
position against the bundled J2000 IAU/Delporte constellation polygons, then
refines every detected boundary crossing to the nearest minute.
"""
from __future__ import annotations

import csv
import json
import math
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
BOUNDARIES_FILE = ROOT / "data" / "iau-constellation-bounds.json"
OUTPUT_FILE = ROOT / "data" / "planetary-events-2027.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"
BELIZE = ZoneInfo("America/Belize")
UTC = timezone.utc

START_UTC = datetime(2026, 12, 18, 6, 0, tzinfo=UTC)
STOP_UTC = datetime(2027, 12, 18, 6, 0, tzinfo=UTC)
SAMPLE_STEP = "1 h"
REFINE_STEP = "1 m"

BODIES = [
    ("sun", "Sonce", "10"),
    ("moon", "Luna", "301"),
    ("mercury", "Merkur", "199"),
    ("venus", "Venera", "299"),
    ("mars", "Mars", "499"),
    ("jupiter", "Jupiter", "599"),
    ("saturn", "Saturn", "699"),
    ("uranus", "Uran", "799"),
    ("neptune", "Neptun", "899"),
    ("pluto", "Pluton (pritlikavi planet)", "999"),
]


def wrap_ra(value: float) -> float:
    return ((value + 180.0) % 360.0) - 180.0


def unwrap_ring(ring: list[list[float]], reference_lon: float) -> list[list[float]]:
    if not ring:
        return ring
    points = [[ring[0][0], ring[0][1]]]
    for x, y in ring[1:]:
        previous = points[-1][0]
        while x - previous > 180:
            x -= 360
        while x - previous < -180:
            x += 360
        points.append([x, y])
    longitudes = [point[0] for point in points]
    center = (min(longitudes) + max(longitudes)) / 2
    shift = 360 * math.floor((reference_lon - center) / 360 + 0.5)
    return [[point[0] + shift, point[1]] for point in points]


def point_in_ring(x: float, y: float, ring: list[list[float]]) -> bool:
    points = unwrap_ring(ring, x)
    inside = False
    j = len(points) - 1
    for i in range(len(points)):
        xi, yi = points[i]
        xj, yj = points[j]
        if (yi > y) != (yj > y):
            cross_x = (xj - xi) * (y - yi) / (yj - yi) + xi
            if x < cross_x:
                inside = not inside
        j = i
    return inside


def contains(feature: dict, lon: float, lat: float) -> bool:
    geometry = feature.get("geometry") or {}
    if geometry.get("type") == "Polygon":
        polygons = [geometry.get("coordinates", [])]
    elif geometry.get("type") == "MultiPolygon":
        polygons = geometry.get("coordinates", [])
    else:
        return False

    for polygon in polygons:
        if not polygon or not point_in_ring(lon, lat, polygon[0]):
            continue
        if not any(point_in_ring(lon, lat, hole) for hole in polygon[1:]):
            return True
    return False


def constellation_at(features: list[dict], ra_deg: float, dec_deg: float) -> str | None:
    lon = wrap_ra(ra_deg)
    for feature in features:
        if contains(feature, lon, dec_deg):
            return feature["id"]
    return None


def parse_horizons_response(payload: dict) -> list[tuple[datetime, float, float]]:
    if payload.get("error"):
        raise RuntimeError(str(payload["error"]))
    result = payload.get("result", "")
    if "$$SOE" not in result or "$$EOE" not in result:
        raise RuntimeError("Horizons response did not contain an ephemeris table.")

    table = result.split("$SOE", 1)[1].split("$EOE", 1)[0]
    rows: list[tuple[datetime, float, float]] = []
    date_pattern = re.compile(r"(\d{4}-[A-Za-z]{3}-\d{2}\s+\d{2}:\d{2})")
    number_pattern = re.compile(r"[-+]?(?:\d+\.\d*|\.\d+|\d+)(?:[Ee][-+]?\d+)?")
    for line in table.splitlines():
        match = date_pattern.search(line)
        if not match:
            continue
        try:
            stamp = datetime.strptime(match.group(1), "%Y-%b-%d %H:%M").replace(tzinfo=UTC)
        except ValueError:
            continue
        tail = line[match.end():]
        values = [float(value) for value in number_pattern.findall(tail)]
        if len(values) < 2:
            continue
        # Horizons may include a Julian date before the coordinates. The final
        # two numeric fields for QUANTITIES=45 are inertial apparent RA and DEC.
        ra_deg, dec_deg = values[-2], values[-1]
        if not (0.0 <= ra_deg < 360.0 and -90.0 <= dec_deg <= 90.0):
            continue
        rows.append((stamp, ra_deg, dec_deg))
    return rows


def query_horizons(body_id: str, start: datetime, stop: datetime, step: str) -> list[tuple[datetime, float, float]]:
    params = {
        "format": "json",
        "COMMAND": f"'{body_id}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'500@399'",
        "START_TIME": f"'{start.strftime('%Y-%m-%d %H:%M')}'",
        "STOP_TIME": f"'{stop.strftime('%Y-%m-%d %H:%M')}'",
        "STEP_SIZE": f"'{step}'",
        "QUANTITIES": "'45'",
        "REF_SYSTEM": "'ICRF'",
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
        "APPARENT": "'AIRLESS'",
        "TIME_DIGITS": "'MINUTES'",
        "EXTRA_PREC": "'YES'",
        "CAL_FORMAT": "'CAL'",
    }
    url = API_URL + "?" + urlencode(params)
    request = Request(url, headers={"User-Agent": "BLINKITA13-ephemeris-generator/1.0"})
    with urlopen(request, timeout=180) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return parse_horizons_response(payload)


def ecliptic_longitude(ra_deg: float, dec_deg: float) -> float:
    ra = math.radians(ra_deg)
    dec = math.radians(dec_deg)
    obliquity = math.radians(23.4392911)
    longitude = math.degrees(math.atan2(
        math.sin(ra) * math.cos(obliquity) + math.tan(dec) * math.sin(obliquity),
        math.cos(ra),
    ))
    return longitude % 360.0


def event_record(body: tuple[str, str, str], stamp: datetime, ra: float, dec: float,
                 from_constellation: str, to_constellation: str, direction: str) -> dict:
    local = stamp.astimezone(BELIZE)
    return {
        "body": body[0],
        "bodyName": body[1],
        "date": local.strftime("%Y-%m-%d"),
        "time": local.strftime("%H:%M"),
        "utc": stamp.strftime("%Y-%m-%dT%H:%MZ"),
        "from": from_constellation,
        "to": to_constellation,
        "direction": direction,
        "raDeg": round(ra, 7),
        "decDeg": round(dec, 7),
    }


def crossings_for_body(features: list[dict], body: tuple[str, str, str]) -> list[dict]:
    body_id = body[2]
    sample_step = "15 min" if body[0] == "moon" else SAMPLE_STEP
    samples = query_horizons(body_id, START_UTC, STOP_UTC, sample_step)
    if len(samples) < 2:
        raise RuntimeError(f"No usable Horizons samples returned for {body[1]}.")

    classified = [
        (stamp, ra, dec, constellation_at(features, ra, dec))
        for stamp, ra, dec in samples
    ]
    events: list[dict] = []

    for left, right in zip(classified, classified[1:]):
        t0, _, _, old_name = left
        t1, _, _, new_name = right
        if not old_name or not new_name or old_name == new_name:
            continue

        # Re-query only the short crossing interval at one-minute resolution.
        fine = query_horizons(body_id, t0, t1, REFINE_STEP)
        crossing = None
        previous_position = (t0, left[1], left[2], old_name)
        for stamp, ra, dec in fine:
            current = constellation_at(features, ra, dec)
            if current and current != old_name:
                crossing = (stamp, ra, dec, current, previous_position)
                break
            if current:
                previous_position = (stamp, ra, dec, current)

        if crossing is None:
            # Keep the bracketed transition visible, but do not invent a minute.
            stamp, ra, dec, current = right
            direction_left, direction_right = left, right
        else:
            stamp, ra, dec, current, previous_position = crossing
            direction_left = (previous_position[0], previous_position[1], previous_position[2])
            direction_right = (stamp, ra, dec)

        delta_lon = (ecliptic_longitude(direction_right[1], direction_right[2]) - ecliptic_longitude(direction_left[1], direction_left[2]) + 180) % 360 - 180
        direction = "retrograde" if delta_lon < 0 else "direct"
        events.append(event_record(body, stamp, ra, dec, old_name, current, direction))

    return events


def main() -> int:
    if not BOUNDARIES_FILE.exists():
        print(f"Missing boundary dataset: {BOUNDARIES_FILE}", file=sys.stderr)
        return 2

    boundary_data = json.loads(BOUNDARIES_FILE.read_text(encoding="utf-8"))
    features = boundary_data.get("features", [])
    if len({feature.get("id") for feature in features}) != 88:
        raise RuntimeError("Expected exactly 88 distinct IAU constellation polygons.")

    all_events: list[dict] = []
    for index, body in enumerate(BODIES, start=1):
        print(f"[{index}/{len(BODIES)}] Querying {body[1]} ...", flush=True)
        all_events.extend(crossings_for_body(features, body))
        time.sleep(0.5)

    all_events.sort(key=lambda event: (event["date"], event["time"], event["body"]))
    output = {
        "schemaVersion": 1,
        "period": {"start": "2026-12-18", "end": "2027-12-17"},
        "timeZone": "America/Belize",
        "source": "JPL Horizons geocentric apparent ephemerides + IAU Delporte constellation boundaries",
        "coordinateFrame": "ICRF inertial apparent RA/Dec (J2000 boundary frame)",
        "sampling": {"standard": SAMPLE_STEP, "moon": "15 min", "crossingRefinement": REFINE_STEP},
        "status": "generated_from_jpl_horizons",
        "events": all_events,
    }
    OUTPUT_FILE.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(all_events)} crossings to {OUTPUT_FILE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
