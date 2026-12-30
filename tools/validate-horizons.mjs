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
const { resolveAstronomicalTimeScales } = await import(new URL("../assets/planetarium/js/natal-timescales.js", import.meta.url));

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

function eclipticDateToJ2000(longitudeDate, obliquityDate, centuriesFromJ2000) {
  const lambda=longitudeDate*rad,xDate=Math.cos(lambda);
  const yDate=Math.sin(lambda)*Math.cos(obliquityDate),zDate=Math.sin(lambda)*Math.sin(obliquityDate);
  const t=centuriesFromJ2000;
  const zeta=((2306.2181*t+.30188*t*t+.017998*t*t*t)/3600)*rad;
  const zPrecession=((2306.2181*t+1.09468*t*t+.018203*t*t*t)/3600)*rad;
  const theta=((2004.3109*t-.42665*t*t-.041833*t*t*t)/3600)*rad;
  const x1=Math.cos(zPrecession)*xDate+Math.sin(zPrecession)*yDate;
  const y1=-Math.sin(zPrecession)*xDate+Math.cos(zPrecession)*yDate;
  const x2=Math.cos(theta)*x1+Math.sin(theta)*zDate;
  const z2=-Math.sin(theta)*x1+Math.cos(theta)*zDate;
  const xEq=Math.cos(zeta)*x2+Math.sin(zeta)*y1;
  const yEq=-Math.sin(zeta)*x2+Math.cos(zeta)*y1;
  const epsJ2000=23.439291111*rad;
  const y=yEq*Math.cos(epsJ2000)+z2*Math.sin(epsJ2000);
  const zEcliptic=-yEq*Math.sin(epsJ2000)+z2*Math.cos(epsJ2000);
  return norm(Math.atan2(y,xEq)/rad);
}

function gmst82(jdUt1) {
  // Independent implementation of ERFA/SOFA eraGmst82, IAU 1982.
  const d1 = 2400000.5;
  const d2 = jdUt1 - d1;
  const t = (d1 + (d2 - 2451545.0)) / 36525;
  const fractionSeconds = 86400 * ((d1 % 1) + (d2 % 1));
  const a = 24110.54841 - 43200;
  const b = 8640184.812866;
  const c = 0.093104;
  const d = -6.2e-6;
  const seconds = a + (b + (c + d * t) * t) * t + fractionSeconds;
  return ((seconds * Math.PI / 43200) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
}
function independentAngles(jdUt1, jdTt, latitude, longitude) {
  const Ttt = (jdTt - 2451545) / 36525;
  const theta = gmst82(jdUt1) + longitude * rad;
  const phi = latitude * rad;
  const eps = ((84381.448 - 46.8150*Ttt - 0.00059*Ttt*Ttt + 0.001813*Ttt*Ttt*Ttt) / 3600) * rad;
  const A = Math.cos(phi) * Math.cos(theta);
  const B = Math.sin(phi) * Math.sin(eps) + Math.cos(phi) * Math.cos(eps) * Math.sin(theta);
  const wrapPi = x => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  const candidates = [Math.atan2(-A, B), Math.atan2(-A, B) + Math.PI];
  const rising = candidates.find(lambda => {
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
    return wrapPi(theta - ra) < 0;
  });
  return {
    Ascendent: norm(rising / rad),
    Descendent: norm(rising / rad + 180),
    "Sredina neba": norm(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) / rad),
    "Dno neba": norm(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) / rad + 180)
  };
}
const gmst82Reference = gmst82(2453736.5);
if (Math.abs(gmst82Reference - 1.754174981860675096) > 1e-12) {
  throw new Error("Independent IAU 1982 GMST reference does not match ERFA test vector.");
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
console.log("Body\tBLINKITA (fixed J2000)\tHorizons\t|Δ|");
for (const [body, target, tolerance] of bodies) {
  const modelDateLongitude = modelByBody.get(body);
  if (!Number.isFinite(modelDateLongitude)) {
    console.log(body + "\tMISSING IN BLINKITA MODEL\t—\t—");
    failures.push(body + ": missing from BLINKITA model");
    continue;
  }
  const modelJ2000 = norm(modelDateLongitude);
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
  const meanNorth=norm(modelByBody.get("Severni lunin vozel"));
  const meanSouth=norm(modelByBody.get("Juzni lunin vozel"));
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

console.log("\nDaily motion · BLINKITA model vs JPL Horizons");
console.log("BLINKITA speed is reported for calibration; no acceptance threshold is applied until a wider date sample is reviewed.");
for (const [body,target] of [["Merkur","199"],["Venera","299"],["Mars","499"],["Jupiter","599"],["Saturn","699"],["Uran","799"],["Neptun","899"],["Pluton","999"]]) {
  const state=statesByBody.get(body);
  if(!state) continue;
  const vectorMotion=longitudeMotion(state);
  // Use a quarter-day central difference: a full-day interval can smear
  // rapidly changing velocity around a station and falsely fail the
  // instantaneous Horizons vector derivative comparison.
  const speedWindowDays = 0.25;
  const [before,after] = await Promise.all([
    horizonsState(target,shifted(-speedWindowDays)),
    horizonsState(target,shifted(speedWindowDays))
  ]);
  const finiteDifference=((longitude(after)-longitude(before)+540)%360-180)/(2*speedWindowDays);
  const jplConsistencyDelta=Math.abs(vectorMotion-finiteDifference);
  const modelPosition=chart.positions.find(position=>position.body===body);
  const modelMotion=modelPosition?.dailyMotionDeg;
  const modelMotionDelta=Number.isFinite(modelMotion)?Math.abs(modelMotion-finiteDifference):Number.NaN;
  const direction=vectorMotion < 0 ? "RETROGRADNO ℞" : vectorMotion > 0 ? "DIREKTNO" : "STACIONARNO";
  console.log([
    body,
    "BLINKITA "+(Number.isFinite(modelMotion)?modelMotion.toFixed(6):"—")+"°/dan",
    "JPL vektor "+vectorMotion.toFixed(6)+"°/dan",
    "JPL ±1 dan "+finiteDifference.toFixed(6)+"°/dan",
    "razlika model/JPL "+(Number.isFinite(modelMotionDelta)?modelMotionDelta.toFixed(6):"—")+"°/dan",
    direction
  ].join("\\t"));
  check(body+" · JPL vector/finite-difference consistency",jplConsistencyDelta,0.001,"°/dan");
  if(Math.abs(vectorMotion)>0.01 && Math.abs(finiteDifference)>0.01 && Math.sign(vectorMotion)!==Math.sign(finiteDifference)) {
    failures.push(body+": JPL retrograde direction disagrees with independent ±1-day longitude difference");
  }
  await pause(250);
}
// Validate local horizon/meridian angles across high latitudes, the date line,
// and historical/modern epochs. Exact geographic poles are intentionally excluded:
// longitude and the local meridian are not uniquely defined there.
const observerSites = [
  { name: "Equator / Greenwich", latitude: 0, longitude: 0 },
  { name: "Ljubljana", latitude: 46.0569, longitude: 14.5058 },
  { name: "Tromsø", latitude: 69.6492, longitude: 18.9553 },
  { name: "Sydney", latitude: -33.8688, longitude: 151.2093 },
  { name: "Arctic Circle", latitude: 66.56, longitude: 0 },
  { name: "Antarctic Circle", latitude: -66.56, longitude: 0 },
  { name: "High Arctic", latitude: 80, longitude: 0 },
  { name: "High Antarctic", latitude: -80, longitude: 0 },
  { name: "Near North Pole", latitude: 89.9, longitude: 17.5 },
  { name: "Near South Pole", latitude: -89.9, longitude: -17.5 },
  { name: "Date line east", latitude: 35, longitude: 179.9 },
  { name: "Date line west", latitude: -35, longitude: -179.9 }
];
const angleValidationMoments = [
  { date, time, label: "requested UTC moment" },
  { date: "1890-01-01", time: "12:00", label: "historical epoch" },
  { date: "1985-06-15", time: "00:00", label: "1985 epoch" },
  { date: "2027-10-07", time: "14:37", label: "2027 Mercury retrograde epoch" }
];
for (const moment of angleValidationMoments) {
  const momentUtc = new Date(moment.date + "T" + moment.time + ":00Z");
  const momentScales = resolveAstronomicalTimeScales(momentUtc);
  const momentTtt = (momentScales.jdTt - 2451545) / 36525;
  for (const site of observerSites) {
    const siteChart = calculateNatalChart({
      date: moment.date, time: moment.time, latitude: site.latitude, longitude: site.longitude, utcOffsetHours: 0
    });
    const sitePositions = new Map(siteChart.positions.map(position => [position.body, position.eclipticLongitude]));
    const references = independentAngles(momentScales.jdUt1,momentScales.jdTt,site.latitude,site.longitude);
    for (const [body,reference] of Object.entries(references)) {
      const model=norm(sitePositions.get(body));
      const obliquity=((84381.448-46.8150*momentTtt-0.00059*momentTtt*momentTtt+0.001813*momentTtt*momentTtt*momentTtt)/3600)*rad;
      const referenceJ2000=eclipticDateToJ2000(reference,obliquity,momentTtt);
      const delta=angleDifference(model,referenceJ2000);
      console.log([moment.label,site.name,body,model.toFixed(6)+"°",referenceJ2000.toFixed(6)+"°",delta.toFixed(6)+"°"].join("\\t"));
      check(moment.label+" · "+site.name+" · "+body,delta,0.001);
    }
  }
}
if (failures.length) {
  console.error("\nEphemeris validation failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else {
  console.log("\nEphemeris validation passed: all comparisons are within calibrated tolerances.");
}
