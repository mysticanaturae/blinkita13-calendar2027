import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

async function loadModule(path) {
  const source = await readFile(resolve(process.cwd(), path), "utf8");
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
}
const core = await loadModule("assets/planetarium/js/natal-core.js");
const timezone = await loadModule("assets/planetarium/js/natal-timezone.js");
const natalEphemerisApi = await loadModule("api/natal-ephemeris.js");

test("JPL natal endpoint parses Chiron, Moon, true lunar nodes and five outer planets", async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    const parsed = new URL(url);
    const command = parsed.searchParams.get("COMMAND");
    const tlist = parsed.searchParams.get("TLIST") || "";
    const isChiron = command.includes("2060;");
    const moonY = tlist.includes("1999-12-31") ? 0.01 : tlist.includes("2000-01-02") ? -0.01 : 0;
    const result = isChiron
      ? "$$SOE\n2460000 = test\n X = 1.0 Y = 0.0 Z = 0.0\n VX = 0.0 VY = 0.01 VZ = 0.0\n$$EOE"
      : "$$SOE\n2460000 = test\n X = 1.0 Y = " + moonY + " Z = 0.0\n VX = 0.0 VY = 0.017 VZ = 0.001\n$$EOE"
    return { ok: true, json: async () => ({ result }) };
  };
  const res = {
    statusCode: 200, body: null,
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  try {
    await natalEphemerisApi.default({
      method: "GET",
      query: { datetime: "2000-01-01T12:00:00.000Z" }
    }, res);
  } finally {
    global.fetch = originalFetch;
  }
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.chiron.longitudeJ2000, 0);
  assert.equal(res.body.moon.longitudeJ2000, 0);
  assert.equal(res.body.lunarNodes.northLongitudeJ2000, 0);
  assert.equal(res.body.lunarNodes.southLongitudeJ2000, 180);
  assert.ok(res.body.lunarNodes.dailyMotionJ2000 < 0, "true lunar node should show retrograde motion in this fixture");
  assert.ok(res.body.chiron.dailyMotionJ2000 > 0);
  assert.ok(res.body.moon.dailyMotionJ2000 > 0);
  for (const body of ["Jupiter","Saturn","Uran","Neptun","Pluton"]) {
    assert.equal(res.body.planets[body].longitudeJ2000, 0);
    assert.ok(res.body.planets[body].dailyMotionJ2000 > 0);
  }
});

test("BLINKITA 13 returns thirteen personal houses and all seventeen calculated points", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  assert.equal(chart.houses.length, 13);
  assert.equal(chart.positions.length, 17);
  assert.equal(chart.houses[0].name, chart.positions.find(p => p.body === "Ascendent").constellation);
  assert.equal(chart.modelVersion, core.NATAL_MODEL_VERSION);
});

test("JPL Chiron position replaces the provisional point and updates its house exactly once", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  core.applyJplChironLongitude(chart, 151.234567, "NASA/JPL Horizons", -0.002);
  const chiron = chart.positions.find(p => p.body === "Kiron");
  assert.equal(chiron.ephemerisSource, "NASA/JPL Horizons");
  assert.ok(chiron.dailyMotionDeg < 0);
  assert.equal(chiron.retrograde, true);
  assert.equal(chart.chironEphemeris.longitudeJ2000, 151.234567);
  const houseEntries = chart.houses.flatMap(h => h.planets).filter(p => p.body === "Kiron");
  assert.equal(houseEntries.length, 1);
  assert.equal(houseEntries[0].sign, chiron.constellation);
});

test("JPL true lunar nodes replace mean nodes, houses, velocity and retrograde state", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  core.applyJplLunarNodes(chart, 123.456789, "NASA/JPL Horizons", -0.05);
  const north = chart.positions.find(p => p.body === "Severni lunin vozel");
  const south = chart.positions.find(p => p.body === "Juzni lunin vozel");
  assert.equal(north.ephemerisSource, "NASA/JPL Horizons");
  assert.equal(south.ephemerisSource, "NASA/JPL Horizons");
  assert.ok(north.dailyMotionDeg < 0);
  assert.ok(south.dailyMotionDeg < 0);
  assert.equal(north.retrograde, true);
  assert.equal(south.retrograde, true);
  assert.ok(Math.abs(((south.eclipticLongitude - north.eclipticLongitude + 360) % 360) - 180) < 1e-9);
  for (const body of ["Severni lunin vozel", "Juzni lunin vozel"]) {
    assert.equal(chart.houses.flatMap(h => h.planets).filter(p => p.body === body).length, 1);
  }
});

test("JPL Moon position replaces the approximate point and updates its house", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  core.applyJplMoonLongitude(chart, 212.345678, 13.176, "NASA/JPL Horizons");
  const moon = chart.positions.find(p => p.body === "Luna");
  assert.equal(moon.ephemerisSource, "NASA/JPL Horizons");
  assert.ok(moon.dailyMotionDeg > 0);
  assert.equal(moon.retrograde, false);
  assert.equal(chart.houses.flatMap(h => h.planets).filter(p => p.body === "Luna").length, 1);
});


test("JPL outer planets replace analytical positions and update their houses once", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  const planets = Object.fromEntries(["Jupiter","Saturn","Uran","Neptun","Pluton"].map((body, index) =>
    [body, { longitudeJ2000: 40 + index * 50, dailyMotionJ2000: index === 1 ? -0.02 : 0.01 }]
  ));
  core.applyJplPlanetPositions(chart, planets, "NASA/JPL Horizons");
  for (const body of ["Jupiter","Saturn","Uran","Neptun","Pluton"]) {
    const position = chart.positions.find(item => item.body === body);
    assert.equal(position.ephemerisSource, "NASA/JPL Horizons");
    assert.equal(chart.houses.flatMap(h => h.planets).filter(item => item.body === body).length, 1);
  }
  assert.equal(chart.positions.find(item => item.body === "Saturn").retrograde, true);
  assert.deepEqual(chart.outerPlanetEphemeris.bodies, ["Jupiter","Saturn","Uran","Neptun","Pluton"]);
});

test("all thirteen unequal ecliptic intervals map to their established BLINKITA names", () => {
  const starts = [266.238,299.656,327.488,351.650,388.687,413.417,450.140,477.988,498.038,533.851,577.810,601.047,607.638];
  const expected = ["Strelec","Kozorog","Vodnar","Ribi","Oven","Bik","Dvojčka","Rak","Lev","Devica","Tehtnica","Škorpijon","Ophiuchus"];
  assert.deepEqual(starts.map(value => core.constellationForLongitude(value + 0.001)), expected);
  assert.equal(core.constellationForLongitude(607.639), "Ophiuchus");
});

test("invalid calendar dates and invalid local times are rejected", () => {
  assert.throws(() => core.calculateNatalChart({date:"2023-02-29",time:"12:00",latitude:0,longitude:0,utcOffsetHours:0}));
  assert.throws(() => core.calculateNatalChart({date:"2024-02-29",time:"24:00",latitude:0,longitude:0,utcOffsetHours:0}));
});

test("historical offsets resolve Belize and Ljubljana winter/summer correctly", () => {
  assert.equal(timezone.resolveBirthLocalTime("2024-01-01","12:00","America/Belize").selected.utcOffsetHours, -6);
  assert.equal(timezone.resolveBirthLocalTime("2024-07-01","12:00","Europe/Ljubljana").selected.utcOffsetHours, 2);
  assert.equal(timezone.resolveBirthLocalTime("2024-01-01","12:00","Europe/Ljubljana").selected.utcOffsetHours, 1);
});

test("DST spring gaps are rejected and autumn repeated times are explicitly marked", () => {
  assert.throws(() => timezone.resolveBirthLocalTime("2024-03-31","02:30","Europe/Ljubljana"), /ni obstajala/);
  const repeated = timezone.resolveBirthLocalTime("2024-10-27","02:30","Europe/Ljubljana");
  assert.equal(repeated.ambiguous, true);
  assert.equal(repeated.candidates.length, 2);
  assert.equal(repeated.selectionRule, "earlier-instant");
  assert.equal(repeated.selected.utc, "2024-10-27T00:30:00.000Z");
});

test("natal positions include daily motion and retrograde flags; all thirteen houses expose cusp longitudes", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  assert.equal(chart.houses.length, 13);
  assert.ok(chart.houses.every(h => Number.isFinite(h.cuspLongitude)));
  assert.ok(chart.positions.filter(p => !["Ascendent","Descendent","Sredina neba","Dno neba"].includes(p.body)).every(p =>
    Number.isFinite(p.dailyMotionDeg) && typeof p.retrograde === "boolean"
  ));
  assert.equal(chart.positions.find(p => p.body === "Ascendent").dailyMotionDeg, null);
});
