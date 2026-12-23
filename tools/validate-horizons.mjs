#!/usr/bin/env node
/**
 * BLINKITA 13 · independent ephemeris comparison
 * CI-triggered validation run.
 *
 * Run from the repository root:
 *   node tools/validate-horizons.mjs 2026-12-22 00:00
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
  const start = result.indexOf("$$SOE");
  const end = result.indexOf("$$EOE");
  if (start < 0 || end <= start) throw new Error("Horizons ephemeris block is missing.");
  const block = result.slice(start + 5, end);
  const position = block.match(new RegExp("X\\s*=\\s*" + number + "\\s+Y\\s*=\\s*" + number + "\\s+Z\\s*=\\s*" + number, "i"));
  const velocity = block.match(new RegExp("VX\\s*=\\s*" + number + "\\s+VY\\s*=\\s*" + number + "\\s+VZ\\s*=\\s*" + number, "i"));
  if (!position || !velocity) throw new Error("Horizons state vector could not be parsed.");
  const value = item => Number(item.replace(/[Dd]/g, "E"));
  return {
    x:value(position[1]), y:value(position[2]), z:value(position[3]),
    vx:value(velocity[1]), vy:value(velocity[2]), vz:value(velocity[3])
  };
}

async function horizonsState(target, utcDateTime) {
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
  return parseVector(payload.result || "");
}

function independentAngles(date, time, latitude, longitude) {
  const [year,month,day]=date.split("-").map(Number),[hour,minute]=time.split(":").map(Number);
  const jd=Date.UTC(year,month-1,day,hour,minute)/86400000+2440587.5;
  const T=(jd-2451545)/36525;
  const gmst=norm(280.46061837+360.98564736629*(jd-2451545)+.000387933*T*T-T*T*T/38710000)*rad;
  const theta=gmst+longitude*rad, phi=latitude*rad;
  const eps=(23.439291-.0130042*T)*rad;
  const A=Math.cos(phi)*Math.cos(theta);
  const B=Math.sin(phi)*Math.sin(eps)+Math.cos(phi)*Math.cos(eps)*Math.sin(theta);
  const wrapPi=x=>((x+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  const candidates=[Math.atan2(-A,B),Math.atan2(-A,B)+Math.PI];
  const rising=candidates.find(lambda=>{
    const ra=Math.atan2(Math.cos(eps)*Math.sin(lambda),Math.cos(lambda));
    return wrapPi(theta-ra)<0;
  });
  return {
    Ascendent:norm(rising/rad),
    Descendent:norm(rising/rad+180),
    "Sredina neba":norm(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(eps))/rad),
    "Dno neba":norm(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(eps))/rad+180)
  };
}

const chart = calculateNatalChart({
  date, time, latitude: 46.0569, longitude: 14.5058, utcOffsetHours: 0
});
const utcDateTime = date + " " + time;
const utcMillis = Date.parse(utcDateTime + ":00Z");
if (!Number.isFinite(utcMillis)) throw new Error("Invalid UTC date/time.");
const jd = utcMillis / 86400000 + 2440587.5;
const d = jd - 2451543.5;
const modelByBody = new Map(chart.positions.map(position => [position.body, position.eclipticLongitude]));

console.log("BLINKITA 13 vs JPL Horizons · geocentric ecliptic longitude · " + utcDateTime + " UTC");
console.log("Frame: fixed J2000 ecliptic · geometric vectors · Earth centre");
console.log("Body\\tBLINKITA (J2000 adjusted)\\tHorizons\\t|Δ|");
let moonState=null;
for (const [body, target] of bodies) {
  const modelDateLongitude = modelByBody.get(body);
  if (!Number.isFinite(modelDateLongitude)) {
    console.log(body + "\tMISSING IN BLINKITA MODEL\t—\t—");
    continue;
  }
  // natal-core currently applies this approximate precession term to its
  // longitude output; reverse it to compare in Horizons' fixed J2000 frame.
  const modelJ2000 = norm(modelDateLongitude + 3.82394e-5 * d);
  const state = await horizonsState(target, utcDateTime);
  if (body === "Luna") moonState = state;
  const reference = norm(Math.atan2(state.y, state.x) / rad);
  const delta = angleDifference(modelJ2000, reference);
  console.log([body, modelJ2000.toFixed(6) + "°", reference.toFixed(6) + "°", delta.toFixed(6) + "°"].join("\t"));
  await pause(250);
}

if (moonState) {
  const nodeLongitude = state => {
    const hx=state.y*state.vz-state.z*state.vy;
    const hy=state.z*state.vx-state.x*state.vz;
    return norm(Math.atan2(hx,-hy)/rad);
  };
  const nodeJ2000=nodeLongitude(moonState);
  for (const [body,reference] of [["Severni lunin vozel",nodeJ2000],["Juzni lunin vozel",norm(nodeJ2000+180)]]) {
    const model=norm(modelByBody.get(body)+3.82394e-5*d);
    console.log([body,model.toFixed(6)+"°",reference.toFixed(6)+"°",angleDifference(model,reference).toFixed(6)+"°"].join("\t"));
  }
  const shifted = days => new Date(utcMillis + days*86400000).toISOString().slice(0,16).replace("T"," ");
  const [before,after] = await Promise.all([
    horizonsState("301",shifted(-1)),
    horizonsState("301",shifted(1))
  ]);
  const referenceMotion = ((nodeLongitude(after)-nodeLongitude(before)+540)%360-180)/2;
  for (const body of ["Severni lunin vozel","Juzni lunin vozel"]) {
    const position=chart.positions.find(item=>item.body===body);
    const modelMotion=position.dailyMotionDeg+3.82394e-5;
    console.log([body+" · dnevna hitrost",modelMotion.toFixed(6)+"°/dan",referenceMotion.toFixed(6)+"°/dan",Math.abs(modelMotion-referenceMotion).toFixed(6)+"°/dan"].join("\t"));
  }
}

const angles=independentAngles(date,time,46.0569,14.5058);
for (const [body,reference] of Object.entries(angles)) {
  const model=norm(modelByBody.get(body)+3.82394e-5*d);
  console.log([body,model.toFixed(6)+"°",reference.toFixed(6)+"°",angleDifference(model,reference).toFixed(6)+"°"].join("\t"));
}
