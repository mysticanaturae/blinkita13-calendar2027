/**
 * BLINKITA 13 · JPL Horizons Chiron position proxy
 * Returns geocentric apparent-independent geometric longitude in the J2000 ecliptic frame.
 */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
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
  const tlist = dateTime.replace("T", " ").replace(/\.\d{3}Z$/, "");
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'2060;'",
    OBJ_DATA: "NO",
    MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS",
    CENTER: "'500@399'",
    TLIST: "'" + tlist + "'",
    TLIST_TYPE: "CAL",
    TIME_TYPE: "UT",
    REF_PLANE: "ECLIPTIC",
    REF_SYSTEM: "ICRF",
    VEC_TABLE: "2",
    VEC_CORR: "NONE",
    OUT_UNITS: "AU-D"
  });
  try {
    const response = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + params, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("JPL Horizons returned HTTP " + response.status);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error);
    const result = String(payload.result || "");
    const number = "([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][+-]?\\d+)?)";
    const start = result.indexOf("$SOE");
    const end = result.indexOf("$EOE");
    if (start < 0 || end <= start) throw new Error("JPL Horizons ephemeris block is missing.");
    const block = result.slice(start + 5, end);
    const match = block.match(new RegExp("X\\s*=\\s*" + number + "\\s+Y\\s*=\\s*" + number + "\\s+Z\\s*=\\s*" + number, "i"));
    if (!match) throw new Error("JPL Horizons vector could not be parsed.");
    const value = item => Number(item.replace(/[Dd]/g, "E"));
    const x = value(match[1]), y = value(match[2]), z = value(match[3]);
    const velocityMatch = block.match(new RegExp("VX\\s*=\\s*" + number + "\\s+VY\\s*=\\s*" + number + "\\s+VZ\\s*=\\s*" + number, "i"));
    if (![x,y,z].every(Number.isFinite) || !velocityMatch) throw new Error("JPL Horizons returned an incomplete state vector.");
    const vx = value(velocityMatch[1]), vy = value(velocityMatch[2]), vz = value(velocityMatch[3]);
    if (![vx,vy,vz].every(Number.isFinite)) throw new Error("JPL Horizons returned invalid velocity coordinates.");
    const longitudeJ2000 = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    const dailyMotionJ2000 = (x * vy - y * vx) / (x * x + y * y) * 180 / Math.PI;
    return res.status(200).json({
      body: "2060 Chiron",
      source: "NASA/JPL Horizons",
      target: "2060;",
      center: "Earth geocenter",
      frame: "J2000 ecliptic",
      correction: "geometric",
      datetime: dateTime,
      longitudeJ2000,
      dailyMotionJ2000,
      vectorAU: { x, y, z },
      velocityAUPerDay: { x: vx, y: vy, z: vz }
    });
  } catch (error) {
    return res.status(502).json({ error: "JPL Horizons is temporarily unavailable.", detail: String(error?.message || error) });
  }
}
