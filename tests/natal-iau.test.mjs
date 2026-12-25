import test from "node:test";
import assert from "node:assert/strict";
import { precessJ2000ToB1875, iauConstellationForEquatorial, iauConstellationForEcliptic, iauConstellationLabel } from "../assets/planetarium/js/natal-iau.js";

// J2000 catalogue positions of bright stars. These are deliberately well inside
// their constellations, so tiny catalogue/frame differences cannot change the answer.
const referenceStars = [
  ["Polaris", 37.95456067, 89.26410897, "UMi"],
  ["Sirius", 101.28715533, -16.71611586, "CMa"],
  ["Vega", 279.23473479, 38.78368896, "Lyr"],
  ["Antares", 247.351915, -26.432002, "Sco"],
  ["Regulus", 152.092962, 11.967208, "Leo"],
  ["Betelgeuse", 88.792939, 7.407064, "Ori"],
  ["Arcturus", 213.9153, 19.1824, "Boo"],
  ["Spica", 201.2983, -11.1613, "Vir"],
  ["Fomalhaut", 344.4127, -29.6222, "PsA"],
  ["Canopus", 95.9879, -52.6957, "Car"]
];

test("J2000 to B1875 precession matches independent ERFA matrix reference", () => {
  // ERFA/SOFA IAU 1976 precession matrix evaluated at B1875.0
  // (Besselian epoch JD 2405889.25855), applied to a J2000 equatorial vector.
  const result = precessJ2000ToB1875(123.456, -23.456);
  assert.ok(Math.abs(result.ra - 8.140447876878335) < 1e-9,
    "B1875 right ascension must match the independent matrix result");
  assert.ok(Math.abs(result.dec - (-23.079107030939948)) < 1e-9,
    "B1875 declination must match the independent matrix result");
});

test("IAU J2000 equatorial lookup agrees with independent bright-star reference positions", () => {
  for (const [name, ra, dec, expected] of referenceStars) {
    const result = iauConstellationForEquatorial(ra, dec);
    assert.equal(result?.symbol, expected, name + " must resolve to " + expected);
  }
});

test("IAU ecliptic and equatorial entry points agree for equivalent J2000 coordinates", () => {
  const obliquity = 23.439291111;
  const toRad = value => value * Math.PI / 180;
  const toDeg = value => value * 180 / Math.PI;
  for (const [name, raDeg, decDeg] of referenceStars) {
    const ra = toRad(raDeg);
    const dec = toRad(decDeg);
    const x = Math.cos(dec) * Math.cos(ra);
    const y = Math.cos(dec) * Math.sin(ra);
    const z = Math.sin(dec);
    const eps = toRad(obliquity);
    const eclipticY = y * Math.cos(eps) + z * Math.sin(eps);
    const eclipticZ = -y * Math.sin(eps) + z * Math.cos(eps);
    const longitude = (toDeg(Math.atan2(eclipticY, x)) + 360) % 360;
    const latitude = toDeg(Math.asin(eclipticZ));
    const equatorial = iauConstellationForEquatorial(raDeg, decDeg);
    const ecliptic = iauConstellationForEcliptic(longitude, latitude);
    assert.equal(ecliptic?.symbol, equatorial?.symbol, name + " must match through both coordinate paths");
  }
});

test("IAU lookup rejects invalid equatorial coordinates", () => {
  assert.equal(iauConstellationForEquatorial(Number.NaN, 0), null);
  assert.equal(iauConstellationForEquatorial(0, 91), null);
  assert.equal(iauConstellationForEquatorial(0, -91), null);
});

test("IAU constellation names and Slovenian labels distinguish Antlia from Apus", () => {
  assert.equal(iauConstellationLabel({ symbol: "Ant", name: "Antlia" }), "Zračna črpalka (Antlia)");
  assert.equal(iauConstellationLabel({ symbol: "Aps", name: "Apus" }), "Rajski ptič (Apus)");
});
