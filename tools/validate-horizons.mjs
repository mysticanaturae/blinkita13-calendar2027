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
const { calculateNatalChart } = await import(new URL("../assets/planetarium/js/natal-core.js", import.meta.url));

const date = process.argv[2] || "2026-12-22";
const time = process.argv[3] || "00:00";
const bodies = [
  ["Sonce", "10", 0.05],
  ["Luna", "301", 0.45],
  ["Merkur", "199", 0.05],
  ["Venera", "299", 0.05],
  ["Mars", "499", 0.05],
  ["Jupiter", "599", 0.20],
  ["Saturn", "699", 0.45],
  ["Uran", "799", 0.20],
  ["Neptun", "899", 0.10],
  ["Pluton", "999", 0.45],
  ["Kiron", "2060;", 1.50]
];
const rad = Math.PI / 180;
const norm = value => ((value % 360) + 360) % 360;
const angleDifference = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const failures = [];
function check(label, actual, limit, unit = "°") {
  const passed = Number.isFinite(actual) && actual <= limit;
  console.log((passed ? "PASS" : "FAIL") + " · " + label + " · " +
    (Number.isFinite(actual) ? actual.toFixed(6) : "missing") + unit + " (limit " + limit + unit + ")");
  if (!passed) failures.push(label + ": " + actual + unit + " exceeds " + limit + unit);
}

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
const statesByBody = new Map();
const shifted = days => new Date(utcMillis + days*86400000).toISOString().slice(0,16).replace("T"," ");
const longitude = state => norm(Math.atan2(state.y,state.x)/rad);
const longitudeMotion = state =>
  (state.x*state.vy-state.y*state.vx)/(state.x*state.x+state.y*state.y)/rad;

console.log("BLINKITA 13 vs JPL Horizons · geocentric ecliptic longitude · " + utcDateTime + " UTC");
console.log("Frame: fixed J2000 ecliptic · geometric vectors · Earth centre");
console.log("Body\tBLINKITA (J2000 adjusted)\tHorizons\t|Δ|");
for (const [body, target, tolerance] of bodies) {
  const modelDateLongitude = modelByBody.get(body);
  if (!Number.isFinite(modelDateLongitude)) {
    console.log(body + "\tMISSING IN BLINKITA MODEL\t—\t—");
    failures.push(body + ": missing from BLINKITA model");
    continue;
  }
  const modelJ2000 = norm(modelDateLongitude + 3.82394e-5 * d);
  const state = await horizonsState(target, utcDateTime);
  statesByBody.set(body,state);
  const reference = longitude(state);
  const delta = angleDifference(modelJ2000, reference);
  console.log([body, modelJ2000.toFixed(6) + "°", reference.toFixed(6) + "°", delta.toFixed(6) + "°"].join("\t"));
  check(body, delta, tolerance);
  await pause(250);
}

const moonState=statesByBody.get("Luna");
if (moonState) {
  const nodeLongitude = state => {
    const hx=state.y*state.vz-state.z*state.vy;
    const hy=state.z*state.vx-state.x*state.vz;
    return norm(Math.atan2(hx,-hy)/rad);
  };
  const nodeJ2000=nodeLongitude(moonState);
  const meanNorth=norm(modelByBody.get("Severni lunin vozel")+3.82394e-5*d);
  const meanSouth=norm(modelByBody.get("Juzni lunin vozel")+3.82394e-5*d);
  console.log("Lunina vozla: srednja in trenutna vozla sta različna modela; razlika je informativna, ne test napake.");
  console.log(["Severni lunin vozel · razlika srednji/trenutni",angleDifference(meanNorth,nodeJ2000).toFixed(6)+"°","informativno"].join("\t"));
  console.log(["Juzni lunin vozel · razlika srednji/trenutni",angleDifference(meanSouth,norm(nodeJ2000+180)).toFixed(6)+"°","informativno"].join("\t"));

  const [before,after] = await Promise.all([
    horizonsState("301",shifted(-1)),
    horizonsState("301",shifted(1))
  ]);
  const referenceMotion = ((nodeLongitude(after)-nodeLongitude(before)+540)%360-180)/2;
  const nodeDirection=referenceMotion < 0 ? "RETROGRADNO" : referenceMotion > 0 ? "DIREKTNO" : "STACIONARNO";
  console.log(["Severni lunin vozel · JPL trenutna hitrost",referenceMotion.toFixed(6)+"°/dan",nodeDirection].join("\t"));
  console.log(["Juzni lunin vozel · JPL trenutna hitrost",referenceMotion.toFixed(6)+"°/dan",nodeDirection].join("\t"));
  if(!Number.isFinite(referenceMotion)) failures.push("JPL true lunar-node daily motion is not finite");
}

console.log("\nJPL planetary apparent motion · velocity-vector derivative vs ±1-day longitude difference");
for (const [body,target] of [["Merkur","199"],["Venera","299"],["Mars","499"],["Jupiter","599"],["Saturn","699"],["Uran","799"],["Neptun","899"],["Pluton","999"]]) {
  const state=statesByBody.get(body);
  if(!state) continue;
  const vectorMotion=longitudeMotion(state);
  const [before,after]=await Promise.all([
    horizonsState(target,shifted(-1)),
    horizonsState(target,shifted(1))
  ]);
  const finiteDifference=((longitude(after)-longitude(before)+540)%360-180)/2;
  const motionDelta=Math.abs(vectorMotion-finiteDifference);
  const direction=vectorMotion < 0 ? "RETROGRADNO ℞" : vectorMotion > 0 ? "DIREKTNO" : "STACIONARNO";
  console.log([body,vectorMotion.toFixed(6)+"°/dan",finiteDifference.toFixed(6)+"°/dan",direction].join("\t"));
  check(body+" · JPL daily-motion consistency",motionDelta,0.001,"°/dan");
  if(Math.abs(vectorMotion)>0.01 && Math.abs(finiteDifference)>0.01 && Math.sign(vectorMotion)!==Math.sign(finiteDifference)) {
    failures.push(body+": JPL retrograde direction disagrees with independent ±1-day longitude difference");
  }
  await pause(250);
}
const angles=independentAngles(date,time,46.0569,14.5058);
for (const [body,reference] of Object.entries(angles)) {
  const model=norm(modelByBody.get(body)+3.82394e-5*d);
  const delta=angleDifference(model,reference);
  console.log([body,model.toFixed(6)+"°",reference.toFixed(6)+"°",delta.toFixed(6)+"°"].join("\t"));
  check(body,delta,0.02);
}
if (failures.length) {
  console.error("\nEphemeris validation failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else {
  console.log("\nEphemeris validation passed: all comparisons are within calibrated tolerances.");
}
