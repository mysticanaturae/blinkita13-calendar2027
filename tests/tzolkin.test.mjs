import test from "node:test";
import assert from "node:assert/strict";
import {
  GMT_CORRELATION,
  calculateTzolkin,
  calculatePersonalTzolkinEnergy
} from "../assets/planetarium/js/tzolkin.js";

test("GMT 584283 correlation preserves the established 30 December 2026 baseline", () => {
  const result = calculateTzolkin("2026-12-30");
  assert.equal(result.tone, 4);
  assert.equal(result.sign.name, "Ik’");
  assert.equal(result.combination, "4 Ik’");
  assert.equal(result.cycleDay, 183);
  assert.equal(GMT_CORRELATION, 584283);
});

test("consecutive Gregorian dates advance the traditional 13 by 20 cycle", () => {
  const first = calculateTzolkin("2026-12-30");
  const next = calculateTzolkin("2026-12-31");
  assert.equal(next.tone, 5);
  assert.equal(next.sign.name, "Akbal");
  assert.equal(next.cycleDay, 184);
});

test("the 2012 completion date returns 4 Ahau under GMT 584283", () => {
  const result = calculateTzolkin("2012-12-21");
  assert.equal(result.tone, 4);
  assert.equal(result.sign.name, "Ahau");
});

test("personal overlay follows the documented 13-tone and 20-name modular rules", () => {
  const result = calculatePersonalTzolkinEnergy("2026-12-30", "2026-12-31");
  assert.equal(result.personal.tone, 8);
  assert.equal(result.personal.sign.name, "Kan");
  assert.ok(result.personal.cycleDay >= 1 && result.personal.cycleDay <= 260);
});

test("invalid Gregorian dates are rejected instead of silently rolling over", () => {
  assert.throws(() => calculateTzolkin("2026-02-30"), /ne obstaja/);
  assert.throws(() => calculateTzolkin("not-a-date"), /LLLL-MM-DD/);
});
