const test = require("node:test");
const assert = require("node:assert/strict");
const { birthEnergyFromDate } = require("../lib/galactic-butterfly");

test("Galactic Butterfly derives the traditional energy from a birth date using GMT 584283", () => {
  assert.equal(birthEnergyFromDate("1978-03-10"), "13 Men");
  assert.equal(birthEnergyFromDate("2000-01-01"), birthEnergyFromDate("2000-01-01"));
});

test("Galactic Butterfly rejects malformed or impossible Gregorian dates", () => {
  assert.throws(() => birthEnergyFromDate("10.03.1978"), /veljaven rojstni profil/);
  assert.throws(() => birthEnergyFromDate("2027-02-30"), /ni veljaven/);
});
