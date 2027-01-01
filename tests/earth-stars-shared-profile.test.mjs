import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const earthStars = readFileSync(new URL("../earth-stars/index.html", import.meta.url), "utf8");
const horoscope = readFileSync(new URL("../horoscope/index.html", import.meta.url), "utf8");

test("Earth Stars reads birth data through its own shared-profile app scope", () => {
  assert.match(earthStars, /api\/profiles\?app_key=earth-stars/);
  assert.match(earthStars, /api\/profile\?app_key=earth-stars/);
  assert.match(earthStars, /api\/profile\/active/);
});

test("Earth Stars keeps current location separate from the birth place", () => {
  assert.match(earthStars, /const savedLocation=p\.location_label\|\|""/);
  assert.match(earthStars, /\$\("lightLocation"\)\.value=savedLocation/);
  assert.match(earthStars, /\$\("dailyLightLocation"\)\.value=savedLocation/);
  assert.doesNotMatch(earthStars, /savedLocation\s*\|\|\s*birthPlace/);
});

test("public Earth Star does not publish birth profile fields", () => {
  assert.match(earthStars, /Javna Earth Star pripada tvojem BLINKITA računu/);
  assert.match(earthStars, /rojstni podatki niso objavljeni na zemljevidu/);
});

test("Earth Stars calculates private Tzolk'in context from the selected shared birth profile", () => {
  assert.match(earthStars, /from "\.\.\/assets\/planetarium\/js\/tzolkin\.js"/);
  assert.match(earthStars, /calculateTzolkin\(today\)/);
  assert.match(earthStars, /calculatePersonalTzolkinEnergy\(profile\.birth_date,today\)/);
  assert.match(earthStars, /renderPrivateTzolkin\(activeProfile\)/);
  assert.match(earthStars, /earthStarTzolkinContext/);
  assert.match(earthStars, /TVOJ OSEBNI ČAS · ZASEBNI PRIKAZ/);
});

test("private Tzolk'in birth and daily energies are not auto-copied to the public map", () => {
  assert.match(earthStars, /Javna Tzolk'in oznaka · neobvezno/);
  assert.match(earthStars, /tzolkin_energy:\$\("lightTzolkin"\)\.value/);
  assert.doesNotMatch(earthStars, /\$\("lightTzolkin"\)\.value\s*=\s*personal\./);
});

test("Horoscope never substitutes birth place for current Earth Star location", () => {
  assert.match(horoscope, /savedEarthLocation\|\|localEarthLocation/);
  assert.doesNotMatch(horoscope, /savedEarthLocation\|\|localEarthLocation\|\|natalProfile\?\.birth_place/);
});
