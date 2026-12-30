import { calculateNatalChart } from "./natal-core.js";

const DEG = Math.PI / 180;
const J2000_OBLIQUITY_DEG = 23.439291111;

/**
 * Calculate the rising ecliptic point for an absolute instant and observer.
 * The live-sky date/time controls are interpreted in the browser's local
 * time zone; converting to ISO UTC preserves that exact instant regardless
 * of the selected observing coordinates.
 */
export function calculateLiveAscendant(instant, latitude, longitude) {
  const date = instant instanceof Date ? instant : new Date(instant);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("Izbrani datum in ura nista veljavna.");
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Geografska širina ni veljavna.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Geografska dolžina ni veljavna.");
  }

  const utc = date.toISOString();
  const chart = calculateNatalChart({
    date: utc.slice(0, 10),
    time: utc.slice(11, 16),
    latitude,
    longitude,
    utcOffsetHours: 0
  });
  const ascendant = chart.positions.find(position => position.body === "Ascendent");
  if (!ascendant || !Number.isFinite(ascendant.eclipticLongitude)) {
    throw new Error("Za izbrani trenutek in kraj ni bilo mogoče določiti vzhajajoče točke ekliptike.");
  }

  const lambda = ascendant.eclipticLongitude * DEG;
  const beta = (Number.isFinite(ascendant.eclipticLatitudeJ2000)
    ? ascendant.eclipticLatitudeJ2000 : 0) * DEG;
  const x = Math.cos(beta) * Math.cos(lambda);
  const y = Math.cos(beta) * Math.sin(lambda);
  const z = Math.sin(beta);
  const epsilon = J2000_OBLIQUITY_DEG * DEG;
  const equatorialY = y * Math.cos(epsilon) - z * Math.sin(epsilon);
  const equatorialZ = y * Math.sin(epsilon) + z * Math.cos(epsilon);
  const rightAscensionDeg = (Math.atan2(equatorialY, x) / DEG + 360) % 360;
  const declinationDeg = Math.asin(Math.max(-1, Math.min(1, equatorialZ))) / DEG;

  return {
    instant: chart.utc,
    latitude,
    longitude,
    eclipticLongitudeJ2000: ascendant.eclipticLongitude,
    eclipticLatitudeJ2000: ascendant.eclipticLatitudeJ2000,
    constellation13: ascendant.constellation,
    iauConstellation: ascendant.astronomicalConstellation?.name || null,
    iauSymbol: ascendant.astronomicalConstellation?.symbol || null,
    rightAscensionDeg,
    declinationDeg,
    modelVersion: chart.modelVersion,
    timeScaleSource: chart.timeScales?.source || null
  };
}
