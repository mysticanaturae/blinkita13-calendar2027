#!/usr/bin/env node
/**
 * BLINKITA 13 · independent ephemeris comparison
 * CI-triggered validation run.
 *
 * Run from the repository root:
 *   node --experimental-default-type=module tools/validate-horizons.mjs 2026-12-22 00:00
 *
 * Compares geocentric ecliptic longitudes from natal-core with geometric
 * JPL Horizons vectors in the fixed J2000 ecliptic frame. This is a
 * developer validation tool; it is not called by the public application.
 */
import { readFile } from "node:fs/promises";
const coreSource = await readFile(new URL("../assets/planetarium/js/natal-core.js", import.meta.url), "utf8");
const { calculateNatalChart } = await import("data:text/javascript;base64," + Buffer.from(coreSource).toString("base64"));

const date = process.argv[2] || "2026-12-22";
const time = process.argv[3] || "00:00";
const bodies = [
  ["Sonce", "10"],
  ["Luna", "301"],
  ["Merkur", "199"],
  ["Venera", "299"],
  ["Mars", "499"],
  ["Jupiter", "599"],
  ["Saturn", "699"],
  ["Uran", "799"],
  ["Neptun", "899"],
  ["Pluton", "999"],
  ["Kiron", "2060;"]
];
const rad = Math.PI / 180;
const norm = value => ((value % 360) + 360) % 360;
const angleDifference = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function parseVector(result) {
  const number = "([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][+-]?\\d+)?)";
  const start = result.indexOf("$SOE");
  const end = result.indexOf("$EOE");
  if (start < 0 || end <= start) throw new Error("Horizons ephemeris block is missing.");
  const block = result.slice(start + 5, end);
  const match = block.match(new RegExp("X\\s*=\\s*" + number + "\\s+Y\\s*=\\s*" + number + "\\s+Z\\s*=\\s*" + number, "i"));
  if (!match) throw new Error("Horizons vector could not be parsed. Inspect the raw API result.");
  const value = item => Number(item.replace(/[Dd]/g, "E"));
  return { x: value(match[1]), y: value(match[2]), z: value(match[3]) };
}

async function horizonsLongitude(target, utcDateTime) {
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'" + target + "'",
    OBJ_DATA: "NO",
    MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS",
    CENTER: "500@399",
    TLIST: "'" + utcDateTime + "'",
    TLIST_TYPE: "CAL",
    TIME_TYPE: "UT",
    REF_PLANE: "ECLIPTIC",
    REF_SYSTEM: "ICRF",
    VEC_TABLE: "2",
    VEC_CORR: "NONE",
    OUT_UNITS: "AU-D"
  });
  const response = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + params);
  if (!response.ok) throw new Error("Horizons HTTP " + response.status + " for target " + target);
  const payload = await response.json();
  if (payload.error) throw new Error("Horizons: " + payload.error);
  if (target === "2060;") console.log("JPL Chiron raw ephemeris:\\n" + String(payload.result || "").slice(0, 1800));
  const vector = parseVector(payload.result || "");
  return norm(Math.atan2(vector.y, vector.x) / rad);
}

const chart = calculateNatalChart({
  date, time, latitude: 0, longitude: 0, utcOffsetHours: 0
});
const utcDateTime = date + " " + time;
const utcMillis = Date.parse(utcDateTime + ":00Z");
if (!Number.isFinite(utcMillis)) throw new Error("Invalid UTC date/time.");
const jd = utcMillis / 86400000 + 2440587.5;
const d = jd - 2451543.5;
const modelByBody = new Map(chart.positions.map(position => [position.body, position.eclipticLongitude]));

console.log("BLINKITA 13 vs JPL Horizons · geocentric ecliptic longitude · " + utcDateTime + " UTC");
console.log("Frame: fixed J2000 ecliptic · geometric vectors · Earth centre");
console.log("Body\tBLINKITA (J2000 adjusted)\tHorizons\t|Δ|");
for (const [body, target] of bodies) {
  const modelDateLongitude = modelByBody.get(body);
  if (!Number.isFinite(modelDateLongitude)) {
    console.log(body + "\tMISSING IN BLINKITA MODEL\t—\t—");
    continue;
  }
  // natal-core currently applies this approximate precession term to its
  // longitude output; reverse it to compare in Horizons' fixed J2000 frame.
  const modelJ2000 = norm(modelDateLongitude + 3.82394e-5 * d);
  const reference = await horizonsLongitude(target, utcDateTime);
  const delta = angleDifference(modelJ2000, reference);
  console.log([body, modelJ2000.toFixed(6) + "°", reference.toFixed(6) + "°", delta.toFixed(6) + "°"].join("\t"));
  await pause(250);
}
