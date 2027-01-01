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
  assert.match(earthStars, /Javna Earth Star pripada tvojem BLINKITA računu|Javna Earth Star/);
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

test("Horoscope and Earth Stars record daily presence through the same endpoint", () => {
  assert.match(horoscope, /fetch\("\/api\/lights\/daily"/);
  assert.match(earthStars, /fetch\("\/api\/lights\/daily"/);
  assert.match(horoscope, /tzolkin=lastReading\?\.tzolkin_snapshot/);
  assert.match(horoscope, /tvoja osebna energija:/);
});

test("daily public presence payload does not include private birth or Tzolkin snapshots", () => {
  const handlerStart = horoscope.indexOf('$("markRead").addEventListener("click"');
  const handlerEnd = horoscope.indexOf('$("saveJournal").addEventListener', handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, "daily presence handler should exist");
  const clickHandler = horoscope.slice(handlerStart, handlerEnd);
  const payloadStart = clickHandler.indexOf("JSON.stringify({");
  const payloadEnd = clickHandler.indexOf("})", payloadStart);
  assert.ok(payloadStart >= 0 && payloadEnd > payloadStart, "daily presence request payload should exist");
  const payload = clickHandler.slice(payloadStart, payloadEnd);
  assert.match(payload, /reading_date:today,visitor_token:token\(\),location_label:location/);
  assert.doesNotMatch(payload, /birth_date|tzolkin_snapshot|personal_energy/);
});

test("daily presence uses a stable account identity and atomically claims a guest visit", async () => {
  const lights = readFileSync(new URL("../lib/global-lights.js", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../supabase/migrations/20270101090000_planetarium_daily_light_identity.sql", import.meta.url), "utf8");
  assert.match(lights, /hashVisitorKey\("user:" \+ user\.id\)/);
  assert.match(lights, /rpc\/record_planetarium_daily_light/);
  assert.match(migration, /pg_advisory_xact_lock/i);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /set search_path = ''/i);
  assert.match(migration, /grant select, insert, update, delete on public\\.planetarium_daily_lights to service_role/i);
  assert.match(migration, /create index if not exists planetarium_daily_lights_user_id_idx/i);
  assert.match(migration, /visitor_key_hash\s*=\s*p_visitor_key_hash/i);
  assert.match(migration, /visitor_key_hash\s*=\s*p_user_key_hash/i);
  assert.match(migration, /unique index[\s\S]*reading_date, user_id/i);
});

test("Horoscope and Earth Stars share the same anonymous visitor token and claim guest reads after sign-in", () => {
  assert.match(horoscope, /blinkita13_daily_light_visitor_v1/);
  assert.match(earthStars, /blinkita13_daily_light_visitor_v1/);
  assert.ok(horoscope.includes("claimExistingDailyLight(session)"));
  assert.ok(earthStars.includes("claimExistingDailyLight(session)"));
  assert.match(horoscope, /blinkita13_daily_light_read_/);
  assert.match(earthStars, /blinkita13_daily_light_read_/);
});
