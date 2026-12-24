/**
 * BLINKITA 13 · JPL Horizons natal ephemerides
 * Geocentric geometric state vectors in the fixed J2000 ecliptic frame.
 */
const number = "([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][+-]?\\d+)?)";
const norm = value => ((value % 360) + 360) % 360;
const signedAngle = value => ((value + 540) % 360) - 180;
const eclipticLatitude = vector => Math.atan2(vector.z, Math.hypot(vector.x, vector.y)) * 180 / Math.PI;
const nodeLongitude = moon => {
  const hx = moon.y * moon.vz - moon.z * moon.vy;
  const hy = moon.z * moon.vx - moon.x * moon.vz;
  return norm(Math.atan2(hx, -hy) * 180 / Math.PI);
};
const shiftUtc = (dateTime, days) => new Date(Date.parse(dateTime) + days * 86400000).toISOString();
const value = item => Number(item.replace(/[Dd]/g, "E"));

async function stateVector(target, dateTime) {
  const tlist = dateTime.replace("T", " ").replace(/\.\d{3}Z$/, "");
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'" + target + "'",
    OBJ_DATA: "NO",
    MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS",
    CENTER: "500@399",
    TLIST: "'" + tlist + "'",
    TLIST_TYPE: "CAL",
    TIME_TYPE: "UT",
    REF_PLANE: "ECLIPTIC",
    REF_SYSTEM: "ICRF",
    VEC_TABLE: "2",
    VEC_CORR: "NONE",
    OUT_UNITS: "AU-D"
  });
  const response = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + params, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("JPL Horizons returned HTTP " + response.status + " for " + target);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error);
  const result = String(payload.result || "");
  const start = result.indexOf("$$SOE"), end = result.indexOf("$$EOE");
  if (start < 0 || end <= start) throw new Error("JPL Horizons ephemeris block is missing for " + target);
  const block = result.slice(start + 5, end);
  const position = block.match(new RegExp("X\\s*=\\s*" + number + "\\s+Y\\s*=\\s*" + number + "\\s+Z\\s*=\\s*" + number, "i"));
  const velocity = block.match(new RegExp("VX\\s*=\\s*" + number + "\\s+VY\\s*=\\s*" + number + "\\s+VZ\\s*=\\s*" + number, "i"));
  if (!position || !velocity) throw new Error("JPL Horizons returned an incomplete state vector for " + target);
  const vector = {
    x:value(position[1]), y:value(position[2]), z:value(position[3]),
    vx:value(velocity[1]), vy:value(velocity[2]), vz:value(velocity[3])
  };
  if (!Object.values(vector).every(Number.isFinite)) throw new Error("JPL Horizons returned invalid state-vector values for " + target);
  return vector;
}

export default async function handler(req, res) {
  // Never let validation errors or transient upstream failures poison the CDN cache.
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const dateTime = String(req.query?.datetime || "");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(dateTime) || !Number.isFinite(Date.parse(dateTime))) {
    return res.status(400).json({ error: "A valid UTC datetime is required." });
  }
  const jd = Date.parse(dateTime) / 86400000 + 2440587.5;
  if (jd < 2415020.5 || jd > 2488069.5) {
    return res.status(400).json({ error: "Date is outside the supported Horizons range (1900–2100)." });
  }
  try {
    const targets = [
      ["Jupiter", "599"], ["Saturn", "699"], ["Uran", "799"],
      ["Neptun", "899"], ["Pluton", "999"]
    ];
    const requested = [["chiron", "2060;"], ["moon", "301"], ["sun", "10"], ["moonBefore", "301"], ["moonAfter", "301"], ...targets];
    const vectors = {};
    // Keep the request rate moderate for the public Horizons service.
    for (let i = 0; i < requested.length; i += 3) {
      const batch = await Promise.all(requested.slice(i, i + 3).map(async ([key, target]) =>
        [key, await stateVector(target, key === "moonBefore" ? shiftUtc(dateTime, -1) : key === "moonAfter" ? shiftUtc(dateTime, 1) : dateTime)]
      ));
      for (const [key, vector] of batch) vectors[key] = vector;
    }
    const chiron = vectors.chiron, moon = vectors.moon;
    const chironLongitudeJ2000 = norm(Math.atan2(chiron.y, chiron.x) * 180 / Math.PI);
    const chironDailyMotionJ2000 = (chiron.x * chiron.vy - chiron.y * chiron.vx) /
      (chiron.x * chiron.x + chiron.y * chiron.y) * 180 / Math.PI;
    const northNodeLongitudeJ2000 = nodeLongitude(moon);
    const northNodeBefore = nodeLongitude(vectors.moonBefore);
    const northNodeAfter = nodeLongitude(vectors.moonAfter);
    const northNodeDailyMotionJ2000 = signedAngle(northNodeAfter - northNodeBefore) / 2;
    const moonLongitudeJ2000 = norm(Math.atan2(moon.y, moon.x) * 180 / Math.PI);
    const moonDailyMotionJ2000 = (moon.x * moon.vy - moon.y * moon.vx) / (moon.x * moon.x + moon.y * moon.y) * 180 / Math.PI;
    const sun = vectors.sun;
    const moonToEarth = { x: -moon.x, y: -moon.y, z: -moon.z };
    const moonToSun = { x: sun.x - moon.x, y: sun.y - moon.y, z: sun.z - moon.z };
    const dot = moonToEarth.x * moonToSun.x + moonToEarth.y * moonToSun.y + moonToEarth.z * moonToSun.z;
    const normEarth = Math.hypot(moonToEarth.x, moonToEarth.y, moonToEarth.z);
    const normSun = Math.hypot(moonToSun.x, moonToSun.y, moonToSun.z);
    const phaseCosine = Math.max(-1, Math.min(1, dot / (normEarth * normSun)));
    const illuminationFraction = (1 + phaseCosine) / 2;
    // Differentiate the Earth–Moon–Sun phase geometry using the Horizons
    // state-vector velocities. Positive d(illumination)/dt means waxing.
    const earthVelocity = { x: -moon.vx, y: -moon.vy, z: -moon.vz };
    const sunRelativeVelocity = { x: sun.vx - moon.vx, y: sun.vy - moon.vy, z: sun.vz - moon.vz };
    const dotRate =
      earthVelocity.x * moonToSun.x + earthVelocity.y * moonToSun.y + earthVelocity.z * moonToSun.z +
      moonToEarth.x * sunRelativeVelocity.x + moonToEarth.y * sunRelativeVelocity.y + moonToEarth.z * sunRelativeVelocity.z;
    const earthRadialRate =
      (moonToEarth.x * earthVelocity.x + moonToEarth.y * earthVelocity.y + moonToEarth.z * earthVelocity.z) / (normEarth * normEarth);
    const sunRadialRate =
      (moonToSun.x * sunRelativeVelocity.x + moonToSun.y * sunRelativeVelocity.y + moonToSun.z * sunRelativeVelocity.z) / (normSun * normSun);
    const phaseCosineRate = dotRate / (normEarth * normSun) - phaseCosine * (earthRadialRate + sunRadialRate);
    const illuminationRatePerDay = phaseCosineRate / 2;
    const elongation = norm(Math.atan2(moon.y, moon.x) * 180 / Math.PI - Math.atan2(sun.y, sun.x) * 180 / Math.PI);
    const waxing = Math.abs(illuminationRatePerDay) > 1e-12 ? illuminationRatePerDay > 0 : elongation < 180;
    const phaseAngle = Math.acos(phaseCosine) * 180 / Math.PI;
    let phaseIndex;
    if (waxing) {
      phaseIndex = Math.min(4, Math.floor((180 - phaseAngle + 22.5) / 45));
    } else {
      const waningIndex = Math.floor((phaseAngle + 22.5) / 45);
      phaseIndex = waningIndex >= 4 ? 0 : 4 + waningIndex;
    }
    const phaseNames = ["Mlaj", "Rastoči srp", "Prvi krajec", "Rastoča luna", "Polna luna", "Padajoča luna", "Zadnji krajec", "Padajoči srp"];
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({
      source: "NASA/JPL Horizons",
      datetime: dateTime,
      frame: "J2000 ecliptic",
      center: "Earth geocenter",
      correction: "geometric",
      moon: {
        target: "301 Moon",
        longitudeJ2000: moonLongitudeJ2000,
        latitudeJ2000: eclipticLatitude(moon),
        dailyMotionJ2000: moonDailyMotionJ2000,
        illuminationFraction,
        illuminationPercent: illuminationFraction * 100,
        illuminationRatePerDay,
        phaseAngle,
        phase: phaseNames[phaseIndex],
        waxing
      },
      chiron: {
        target: "2060 Chiron",
        longitudeJ2000: chironLongitudeJ2000,
        latitudeJ2000: eclipticLatitude(chiron),
        dailyMotionJ2000: chironDailyMotionJ2000
      },
      lunarNodes: {
        method: "ascending node from the Moon's geocentric position and velocity vectors",
        northLongitudeJ2000: northNodeLongitudeJ2000,
        dailyMotionJ2000: northNodeDailyMotionJ2000,
        southLongitudeJ2000: norm(northNodeLongitudeJ2000 + 180)
      },
      planets: Object.fromEntries(targets.map(([body]) => {
        const vector = vectors[body];
        const longitudeJ2000 = norm(Math.atan2(vector.y, vector.x) * 180 / Math.PI);
        const dailyMotionJ2000 = (vector.x * vector.vy - vector.y * vector.vx) /
          (vector.x * vector.x + vector.y * vector.y) * 180 / Math.PI;
        return [body, { target: body, longitudeJ2000, latitudeJ2000: eclipticLatitude(vector), dailyMotionJ2000 }];
      }))
    });
  } catch (error) {
    return res.status(502).json({
      error: "JPL Horizons is temporarily unavailable.",
      detail: String(error?.message || error)
    });
  }
}
