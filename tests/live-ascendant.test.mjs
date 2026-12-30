import test from "node:test";
import assert from "node:assert/strict";
import { calculateLiveAscendant } from "../assets/planetarium/js/live-ascendant.js";

test("live Ascendant resolves a BLINKITA 13 and IAU constellation for the selected sky", () => {
  const result = calculateLiveAscendant(
    new Date("2026-12-30T12:00:00.000Z"),
    16.8661,
    -88.2833
  );
  assert.ok(Number.isFinite(result.eclipticLongitudeJ2000));
  assert.ok(Number.isFinite(result.rightAscensionDeg));
  assert.ok(Number.isFinite(result.declinationDeg));
  assert.ok(result.constellation13);
  assert.ok(result.iauConstellation);
  assert.equal(result.modelVersion, "blinkita-13-natal-core-1.3.7");
});

test("live Ascendant changes with the selected instant", () => {
  const first = calculateLiveAscendant(new Date("2026-12-30T06:00:00.000Z"), 16.8661, -88.2833);
  const second = calculateLiveAscendant(new Date("2026-12-30T12:00:00.000Z"), 16.8661, -88.2833);
  const difference = Math.abs(((second.eclipticLongitudeJ2000 - first.eclipticLongitudeJ2000 + 540) % 360) - 180);
  assert.ok(difference > 45, "the rising point should move as the sky rotates");
});

test("live Ascendant rejects invalid observer coordinates and invalid dates", () => {
  assert.throws(() => calculateLiveAscendant(new Date("invalid"), 16, -88), /datum in ura/);
  assert.throws(() => calculateLiveAscendant(new Date("2026-12-30T12:00:00Z"), 91, -88), /širina/);
  assert.throws(() => calculateLiveAscendant(new Date("2026-12-30T12:00:00Z"), 16, 181), /dolžina/);
});
