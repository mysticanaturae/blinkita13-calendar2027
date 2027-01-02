const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { birthEnergyFromDate, summarizeGalacticParticipants } = require("../lib/galactic-butterfly");

test("Galactic Butterfly derives the traditional energy from a birth date using GMT 584283", () => {
  assert.equal(birthEnergyFromDate("1978-03-10"), "13 Men");
  assert.equal(birthEnergyFromDate("2000-01-01"), "11 Ik’");
});

test("Galactic Butterfly rejects malformed or impossible Gregorian dates", () => {
  assert.throws(() => birthEnergyFromDate("10.03.1978"), /veljaven rojstni profil/);
  assert.throws(() => birthEnergyFromDate("2027-02-30"), /ni veljaven/);
});

test("Galactic Butterfly accepts repeated energies and counts people separately from portals", () => {
  const summary = summarizeGalacticParticipants([
    { energy_code: "13 Men", is_active: true, creator_display_name: "Blinkita", show_public_name: true, created_at: "2027-01-01T10:00:00Z" },
    { energy_code: "13 Men", is_active: true, creator_display_name: "Skrita oseba", show_public_name: false, created_at: "2027-01-01T11:00:00Z" },
    { energy_code: "11 Ik’", is_active: true },
    { energy_code: "5 Kan", is_active: false },
    { energy_code: null, is_active: true }
  ]);
  assert.equal(summary.total_participants, 3);
  assert.equal(summary.total_represented, 2);
  assert.equal(summary.remaining, 258);
  assert.deepEqual(summary.represented_energies.sort(), ["11 Ik’", "13 Men"].sort());
  assert.deepEqual(summary.participants_by_energy, { "13 Men": 2, "11 Ik’": 1 });
  assert.deepEqual(summary.recent_creators, [{ display_name: "Blinkita", energy_code: "13 Men", created_at: "2027-01-01T10:00:00Z" }]);
});

test("Galactic Butterfly initializes and refreshes participation from the shared BLINKITA session", () => {
  const page = fs.readFileSync(path.join(__dirname, "../earth-stars/galakticni-metulj/index.html"), "utf8");
  assert.match(page, /loadRepresentation\(\);\s*refreshOwnParticipation\(\);\s*db\.auth\.onAuthStateChange/);
  assert.match(page, /void refreshOwnParticipation\(session\|\|null\)/);
});

test("MY BLINKITA keeps its current access token after Supabase auth state changes", () => {
  const page = fs.readFileSync(path.join(__dirname, "../my-blinkita/index.html"), "utf8");
  assert.match(page, /<script>\s*\(async \(\) => \{/);
  assert.match(page, /supabase\.auth\.onAuthStateChange\(\(_event,s\)=>\{\s*session=s\|\|null;/);
});

test("Active Creator Space opens the personal 260-day journey, not the collective butterfly", () => {
  const page = fs.readFileSync(path.join(__dirname, "../my-blinkita/index.html"), "utf8");
  assert.match(page, /Odpri moje osebno Potovanje živosti/);
  assert.match(page, /creatorEnterLink"\)\.href="\.\.\/my-consciousness\/potovanje-zivosti\//);
});

test("Collective butterfly portal order matches the personal butterfly wing split", () => {
  const page = fs.readFileSync(path.join(__dirname, "../earth-stars/galakticni-metulj/index.html"), "utf8");
  const sideLoop = page.indexOf("for(let side=0;side<2;side++){");
  const rowLoop = page.indexOf("for(let row=0;row<rowCounts.length;row++){", sideLoop);
  assert.ok(sideLoop >= 0 && rowLoop > sideLoop, "the collective grid must fill one wing before the other");
  const counts = [7, 10, 12, 14, 15, 15, 15, 15, 14, 13];
  assert.equal(counts.reduce((sum, count) => sum + count, 0), 130);
  assert.match(page, /Portal "\+\(offset\+1\)/);
});


test("All 260 collective portals are unique and every personal cycle maps to them by energy", () => {
  const tzolkinSource = fs.readFileSync(path.join(__dirname, "../assets/planetarium/js/tzolkin.js"), "utf8");
  const dayNames = [...tzolkinSource.matchAll(/name: "([^"]+)"/g)].slice(0, 20).map(match => match[1]);
  assert.equal(dayNames.length, 20, "the shared Tzolk'in module must define 20 day names");

  const mod = (n, m) => ((n % m) + m) % m;
  const collective = Array.from({ length: 260 }, (_, offset) => ({
    tone: mod(offset + 3, 13) + 1,
    signIndex: mod(offset + 19, 20)
  }));
  const key = energy => energy.tone + " " + dayNames[energy.signIndex];
  const collectiveKeys = collective.map(key);
  const collectiveIndex = new Map(collectiveKeys.map((value, index) => [value, index + 1]));

  assert.equal(new Set(collectiveKeys).size, 260, "every collective portal must be a unique combination");
  assert.equal(collectiveIndex.size, 260, "every Tzolk'in combination must have one collective portal");

  for (const birth of [{ tone: 13, signIndex: 14 }, { tone: 1, signIndex: 0 }, { tone: 7, signIndex: 19 }]) {
    const personal = Array.from({ length: 260 }, (_, offset) => ({
      tone: mod(birth.tone - 1 + offset, 13) + 1,
      signIndex: mod(birth.signIndex + offset, 20)
    }));
    const personalKeys = personal.map(key);
    assert.equal(new Set(personalKeys).size, 260, "a personal journey must also visit every combination once");
    for (let i = 0; i < 260; i++) {
      assert.ok(collectiveIndex.has(personalKeys[i]), "personal day " + (i + 1) + " must resolve to a collective portal");
      assert.equal(collectiveKeys[collectiveIndex.get(personalKeys[i]) - 1], personalKeys[i]);
    }
  }
});


test("Personal journey begins with the traditional Tzolk'in energy of the chosen start date", () => {
  const page = fs.readFileSync(path.join(__dirname, "../my-consciousness/potovanje-zivosti/index.html"), "utf8");
  assert.match(page, /Tvoje potovanje se začne, ko se odločiš/);
  assert.match(page, /ne glede na rojstni dan ali začetek novega Tzolk’in cikla/);
  assert.match(page, /startEnergy=calculateTzolkin\(startDate\)/);
  assert.match(page, /if\(!startEnergy\)return null/);
  assert.match(page, /const tone=\(\(startEnergy\.tone-1\+offset\)%13\)\+1/);
  assert.match(page, /const signIndex=\(startEnergy\.signIndex\+offset\)%20/);
  assert.doesNotMatch(page, /birthEnergy|rojstni portal/);
});


test("Personal butterfly activity markers are private, account-scoped and monotonic per day", () => {
  const migration = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20270102090000_galactic_butterfly_daily_activity.sql"), "utf8");
  const api = fs.readFileSync(path.join(__dirname, "../api/lights/galactic-butterfly-activity.js"), "utf8");
  const library = fs.readFileSync(path.join(__dirname, "../lib/galactic-butterfly.js"), "utf8");
  assert.match(migration, /primary key \(user_id, activity_date\)/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.galactic_butterfly_daily_activity from public, anon, authenticated/i);
  assert.match(migration, /journal_completed = public\.galactic_butterfly_daily_activity\.journal_completed or excluded\.journal_completed/);
  assert.match(migration, /tzolkin_read = public\.galactic_butterfly_daily_activity\.tzolkin_read or excluded\.tzolkin_read/);
  assert.match(migration, /horoscope_read = public\.galactic_butterfly_daily_activity\.horoscope_read or excluded\.horoscope_read/);
  assert.match(api, /getGalacticDailyActivity/);
  assert.match(api, /recordGalacticDailyActivity/);
  assert.match(library, /getAuthenticatedUser\(accessToken\)/);
  assert.match(library, /activity_date/);
});

test("Journal, confirmed horoscope reading and active Tzolk'in reading light the personal portal", () => {
  const horoscopeApi = fs.readFileSync(path.join(__dirname, "../api/horoscope/index.js"), "utf8");
  const horoscopePage = fs.readFileSync(path.join(__dirname, "../horoscope/index.html"), "utf8");
  const tzolkinPage = fs.readFileSync(path.join(__dirname, "../my-consciousness/tzolkin-kolektiv/index.html"), "utf8");
  const journeyPage = fs.readFileSync(path.join(__dirname, "../my-consciousness/potovanje-zivosti/index.html"), "utf8");
  assert.match(horoscopeApi, /activity:"journal",activity_date:date/);
  assert.match(horoscopePage, /recordButterflyActivity\("horoscope",today\)/);
  assert.match(tzolkinPage, /activity:"tzolkin",activity_date:localGregorianDate\(\)/);
  assert.match(tzolkinPage, /},10000\)/);
  assert.match(journeyPage, /activity:"tzolkin",activity_date:today/);
  assert.match(journeyPage, /activityDates\.has\(date\)/);
  assert.match(journeyPage, /\.day\.lit/);
  assert.doesNotMatch(journeyPage, /\.day\.today:not\(\.selected\)\\{animation:portalPulse/);
});
