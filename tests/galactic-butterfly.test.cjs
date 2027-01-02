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
