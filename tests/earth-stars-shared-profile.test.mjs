import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const earthStars = readFileSync(new URL("../earth-stars/index.html", import.meta.url), "utf8");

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
