import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function loadModule(path) {
  return import(pathToFileURL(resolve(process.cwd(), path)).href);
}
const core = await loadModule("assets/planetarium/js/natal-core.js");
const timezone = await loadModule("assets/planetarium/js/natal-timezone.js");
const iau = await loadModule("assets/planetarium/js/natal-iau.js");
const natalEphemerisApi = await loadModule("api/natal-ephemeris.js");
const natalWheel = await loadModule("assets/planetarium/js/natal-wheel.js");
const natalAspects = await loadModule("assets/planetarium/js/natal-aspects.js");
const natalAspectData = await loadModule("assets/planetarium/js/natal-aspect-data.js");
const natalInterpretations = await loadModule("assets/planetarium/js/natal-interpretations.js");


test("natal wheel module loads with the shared motion-state classifier", () => {
  assert.equal(typeof natalWheel.renderNatalWheel, "function");
});

test("daily-motion classification separates retrograde, direct, stationary and unknown", () => {
  assert.equal(core.classifyDailyMotion(-0.0002), "retrograde");
  assert.equal(core.classifyDailyMotion(0.0002), "direct");
  assert.equal(core.classifyDailyMotion(-0.00001), "stationary");
  assert.equal(core.classifyDailyMotion(0), "stationary");
  assert.equal(core.classifyDailyMotion(0.00001), "stationary");
  assert.equal(core.classifyDailyMotion(-0.00005), "retrograde");
  assert.equal(core.classifyDailyMotion(0.00005), "direct");
  assert.equal(core.classifyDailyMotion(null), "unknown");
  assert.equal(core.classifyDailyMotion(Number.NaN), "unknown");
  assert.equal(core.STATIONARY_MOTION_THRESHOLD_DEG_PER_DAY, 0.00005);
});

test("natal wheel and aspect matrix use the same inclusive orb boundary rules", () => {
  for (const aspect of natalAspectData.NATAL_ASPECTS) {
    const angle = aspect.angle === 180 ? 180 - aspect.orb : aspect.angle + aspect.orb;
    const positions = [
      { body:"Sonce", eclipticLongitude:0 },
      { body:"Luna", eclipticLongitude:angle }
    ];
    const wheelMatches = natalWheel.getAspects(positions);
    const matrixMatch = natalAspects.nearestAspect(angle);
    assert.equal(wheelMatches.length, 1, aspect.name + " should appear in the natal wheel at the orb boundary");
    assert.equal(wheelMatches[0].name, aspect.name);
    assert.equal(matrixMatch.name, aspect.name);
    assert.equal(wheelMatches[0].distance, matrixMatch.deviation);
  }
});

test("13 house meanings and zodiac meanings cover the complete BLINKITA 13 sequence", () => {
  const expected=["Strelec","Kozorog","Vodnar","Ribi","Oven","Bik","Dvojčka","Rak","Lev","Devica","Tehtnica","Škorpijon","Ophiuchus"];
  const houseFields=["name","title","domain","core","question","gift","tension"];
  assert.equal(natalInterpretations.houseMeanings.length,13);
  assert.deepEqual(natalInterpretations.houseMeanings.map(h=>h.name),expected);
  assert.deepEqual(Object.keys(natalInterpretations.zodiacMeanings),expected);
  for(const house of natalInterpretations.houseMeanings){
    for(const field of houseFields){
      assert.equal(typeof house[field],"string",house.name+" is missing "+field);
      assert.ok(house[field].trim().length>0,house.name+" has an empty "+field);
    }
  }
  const zodiacFields=["theme","expression","gift","challenge","question"];
  for(const sign of expected){
    const meaning=natalInterpretations.zodiacMeanings[sign];
    for(const field of zodiacFields){
      assert.equal(typeof meaning[field],"string",sign+" is missing "+field);
      assert.ok(meaning[field].trim().length>0,sign+" has an empty "+field);
    }
  }
});

test("complete interpretations exist for all eleven core bodies", () => {
  const expected=["Sonce","Luna","Merkur","Venera","Mars","Jupiter","Saturn","Uran","Neptun","Pluton","Kiron"];
  const required=["title","essence","expression","gift","shadow","growth","question"];
  assert.deepEqual(Object.keys(natalInterpretations.bodyInterpretations).sort(),expected.slice().sort());
  for(const body of expected){
    const entry=natalInterpretations.bodyInterpretations[body];
    for(const field of required)assert.equal(typeof entry[field],"string",body+" is missing "+field);
    for(const field of required)assert.ok(entry[field].trim().length>0,body+" has an empty "+field);
  }
});

test("every shared natal aspect has a complete interpretation", () => {
  const required=["intro","gift","challenge","question"];
  assert.deepEqual(Object.keys(natalAspectData.NATAL_ASPECT_MEANINGS).sort(),natalAspectData.NATAL_ASPECTS.map(x=>x.name).sort());
  for(const aspect of natalAspectData.NATAL_ASPECTS){
    const meaning=natalAspectData.NATAL_ASPECT_MEANINGS[aspect.name];
    for(const field of required)assert.equal(typeof meaning[field],"string",aspect.name+" is missing "+field);
    for(const field of required)assert.ok(meaning[field].trim().length>0,aspect.name+" has an empty "+field);
  }
});

test("wheel and eleven-body matrix agree for every detected core-body pair", () => {
  const coreBodies=["Sonce","Luna","Merkur","Venera","Mars","Jupiter","Saturn","Uran","Neptun","Pluton","Kiron"];
  const positions=coreBodies.map((body,index)=>({body,eclipticLongitude:(index*37)%360}));
  const wheel=natalWheel.getAspects(positions);
  const matrix=natalAspects.calculateNatalAspectMatrix({positions});
  const pairKey=item=>[item.a.body,item.b.body].sort().join("|");
  const wheelCore=new Map(wheel.filter(item=>coreBodies.includes(item.a.body)&&coreBodies.includes(item.b.body)).map(item=>[pairKey(item),item]));
  const matrixCore=new Map(matrix.aspects.map(item=>[pairKey(item),item]));
  assert.equal(matrix.bodies.length,11);
  assert.equal(coreBodies.length*(coreBodies.length-1)/2,55);
  assert.deepEqual([...wheelCore.keys()].sort(),[...matrixCore.keys()].sort());
  for(const [key,item] of matrixCore){
    const wheelItem=wheelCore.get(key);
    assert.equal(wheelItem.name,item.name,key+" aspect name differs");
    assert.equal(wheelItem.angle,item.exactAngle,key+" exact angle differs");
    assert.ok(Math.abs(wheelItem.distance-item.deviation)<1e-10,key+" orb deviation differs");
    assert.ok(Math.abs(wheelItem.separation-item.actualAngle)<1e-10,key+" actual separation differs");
  }
});

test("aspect ranges are disjoint and wraparound remains a conjunction", () => {
  const ranges = natalAspectData.NATAL_ASPECTS.map(x => ({
    name:x.name, min:Math.max(0,x.angle-x.orb), max:Math.min(180,x.angle+x.orb)
  })).sort((a,b) => a.min-b.min);
  for (let i=1;i<ranges.length;i++) {
    assert.ok(ranges[i-1].max < ranges[i].min);
    const gap=(ranges[i-1].max+ranges[i].min)/2;
    assert.equal(natalAspects.nearestAspect(gap),null);
  }
  const positions=[
    {body:"Sonce",eclipticLongitude:359.5},
    {body:"Luna",eclipticLongitude:0.5}
  ];
  const wheel=natalWheel.getAspects(positions);
  const matrix=natalAspects.nearestAspect(1);
  assert.equal(wheel.length,1);
  assert.equal(wheel[0].name,"Konjunkcija");
  assert.equal(matrix.name,"Konjunkcija");
  assert.equal(wheel[0].distance,matrix.deviation);
});

test("aspect orb boundaries are inclusive and stable against floating-point noise", () => {
  for (const aspect of natalAspectData.NATAL_ASPECTS) {
    const direction = aspect.angle === 180 ? -1 : 1;
    const boundary = aspect.angle + direction * aspect.orb;
    const justInside = boundary - direction * 1e-7;
    const justOutside = boundary + direction * 1e-7;
    const floatingPointEdge = boundary + direction * 5e-10;

    assert.equal(natalAspects.nearestAspect(aspect.angle).name, aspect.name);
    assert.equal(natalAspects.nearestAspect(justInside).name, aspect.name,
      aspect.name + " must remain present just inside its orb");
    assert.equal(natalAspects.nearestAspect(boundary).name, aspect.name,
      aspect.name + " must be present exactly at its orb boundary");
    assert.equal(natalAspects.nearestAspect(floatingPointEdge).name, aspect.name,
      aspect.name + " must tolerate sub-nanodegree floating-point noise");
    assert.equal(natalAspects.nearestAspect(justOutside), null,
      aspect.name + " must disappear clearly outside its orb");
  }
  assert.equal(natalAspects.nearestAspect(Number.NaN), null);
  assert.equal(natalAspects.nearestAspect(-0.001), null);
  assert.equal(natalAspects.nearestAspect(180.001), null);
});

test("natal wheel includes node and chart-axis aspects while matrix stays with eleven core bodies", () => {
  const wheelPositions = [
    {body:"Sonce",eclipticLongitude:0},
    {body:"Luna",eclipticLongitude:60},
    {body:"Severni lunin vozel",eclipticLongitude:90},
    {body:"Ascendent",eclipticLongitude:120},
    {body:"Descendent",eclipticLongitude:180},
    {body:"Sredina neba",eclipticLongitude:240},
    {body:"Dno neba",eclipticLongitude:300}
  ];
  const wheelAspects=natalWheel.getAspects(wheelPositions);
  assert.ok(wheelAspects.some(x=>x.a.body==="Sonce"&&x.b.body==="Severni lunin vozel"));
  assert.ok(wheelAspects.some(x=>x.a.body==="Sonce"&&x.b.body==="Ascendent"));
  assert.ok(!wheelAspects.some(x=>
    ["Ascendent","Descendent","Sredina neba","Dno neba"].includes(x.a.body)&&
    ["Ascendent","Descendent","Sredina neba","Dno neba"].includes(x.b.body)
  ));

  const coreBodies=["Sonce","Luna","Merkur","Venera","Mars","Jupiter","Saturn","Uran","Neptun","Pluton","Kiron"];
  const matrixChart={positions:[
    ...coreBodies.map((body,index)=>({body,eclipticLongitude:index*23})),
    ...wheelPositions.slice(2)
  ]};
  const matrix=natalAspects.calculateNatalAspectMatrix(matrixChart);
  assert.equal(matrix.bodies.length,11);
  assert.deepEqual(matrix.bodies.map(x=>x.body),coreBodies);
  assert.ok(matrix.aspects.every(x=>
    coreBodies.includes(x.a.body)&&coreBodies.includes(x.b.body)
  ));
});

test("aspect direction uses instantaneous relative motion and handles exactness", () => {
  const body = (longitude, speed) => ({
    eclipticLongitude: longitude,
    dailyMotionDeg: speed,
    ephemerisSource: "NASA/JPL Horizons"
  });
  const conjunction = { angle: 0 };
  assert.match(natalAspects.classifyAspectMotion(body(10, 1), body(15, 0), conjunction), /približuje/);
  assert.match(natalAspects.classifyAspectMotion(body(10, 0), body(5, 1), conjunction), /približuje/);
  assert.match(natalAspects.classifyAspectMotion(body(10, 1), body(10, 0), conjunction), /eksakten/);
  assert.match(natalAspects.classifyAspectMotion(body(10, 0.00001), body(15, 0), conjunction), /stacionarno/);
  assert.match(natalAspects.classifyAspectMotion(body(10, 1), body(5, 0), conjunction), /oddaljuje/);
  const trine = { angle: 120 };
  // The one-day step would cross exactness; the instantaneous derivative
  // correctly says the aspect is still applying at this instant.
  assert.match(natalAspects.classifyAspectMotion(body(0, -3), body(119, 0), trine), /približuje/);
  assert.match(natalAspects.classifyAspectMotion(body(0, 0), body(120, 0), trine), /eksakten/);
  const fallback = { ...body(0, 1), ephemerisSource: "BLINKITA 13 analytical model" };
  assert.match(natalAspects.classifyAspectMotion(fallback, body(10, 0), conjunction), /ni potrjena/);
});

test("stationary motion is displayed as zero without a negative-zero sign", () => {
  assert.equal(natalWheel.formatDailyMotion(-0.00004, "stationary"), "0.0000°");
  assert.equal(natalWheel.formatDailyMotion(0.00004, "stationary"), "0.0000°");
  assert.equal(natalWheel.formatDailyMotion(-0.00006, "retrograde"), "-0.0001°");
  assert.equal(natalWheel.formatDailyMotion(0.00006, "direct"), "0.0001°");
  assert.equal(natalWheel.formatDailyMotion(null, "unknown"), "—");
});

test("JPL planet positions retain stationary state instead of false retrograde", () => {
  const chart = core.calculateNatalChart({
    date: "2000-01-01", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  const planets = {
    Jupiter: { longitudeJ2000: 40, dailyMotionJ2000: 0.00003 },
    Saturn: { longitudeJ2000: 90, dailyMotionJ2000: 0.0002 },
    Uran: { longitudeJ2000: 140, dailyMotionJ2000: -0.0002 },
    Neptun: { longitudeJ2000: 190, dailyMotionJ2000: 0.01 },
    Pluton: { longitudeJ2000: 240, dailyMotionJ2000: -0.01 }
  };
  core.applyJplPlanetPositions(chart, planets, "NASA/JPL Horizons");
  assert.equal(chart.positions.find(p => p.body === "Jupiter").motionState, "stationary");
  assert.equal(chart.positions.find(p => p.body === "Jupiter").retrograde, false);
  assert.equal(chart.positions.find(p => p.body === "Saturn").motionState, "direct");
  assert.equal(chart.positions.find(p => p.body === "Uran").motionState, "retrograde");
  assert.equal(chart.positions.find(p => p.body === "Neptun").motionState, "direct");
  assert.equal(chart.positions.find(p => p.body === "Pluton").motionState, "retrograde");
});

test("JPL natal endpoint parses Chiron, Moon, true lunar nodes and five outer planets", async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    const parsed = new URL(url);
    const command = parsed.searchParams.get("COMMAND");
    const tlist = parsed.searchParams.get("TLIST") || "";
    const isChiron = command.includes("2060;");
    const isSun = command.includes("10");
    const moonY = tlist.includes("1999-12-31") ? 0.01 : tlist.includes("2000-01-02") ? -0.01 : 0;
    const result = isChiron
      ? "$$SOE\\n2460000 = test\\n X = 1.0 Y = 0.0 Z = 0.0\\n VX = 0.0 VY = 0.01 VZ = 0.0\\n$$EOE"
      : isSun
        ? "$$SOE\\n2460000 = test\\n X = -1.0 Y = 0.0 Z = 0.0\\n VX = 0.0 VY = 0.01 VZ = 0.0\\n$$EOE"
        : "$$SOE\\n2460000 = test\\n X = 1.0 Y = " + moonY + " Z = 0.0\\n VX = 0.0 VY = 0.017 VZ = 0.001\\n$$EOE"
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
  assert.equal(res.body.moon.illuminationFraction, 1);
  assert.equal(res.body.moon.phase, "Polna luna");
  assert.equal(res.body.moon.waxing, false);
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

test("angular IAU constellations use J2000 rather than date-adjusted longitude", () => {
  const chart = core.calculateNatalChart({
    date: "2026-12-22", time: "12:00", latitude: 46.0569, longitude: 14.5058, utcOffsetHours: 1
  });
  const jd = Date.parse(chart.utc) / 86400000 + 2440587.5;
  const d = jd - 2451543.5;
  for (const body of ["Ascendent", "Descendent", "Sredina neba", "Dno neba"]) {
    const position = chart.positions.find(item => item.body === body);
    const longitudeJ2000 = (position.eclipticLongitude + 3.82394e-5 * d) % 360;
    const expected = iau.iauConstellationForEcliptic(longitudeJ2000, 0);
    assert.deepEqual(position.astronomicalConstellation, expected, body + " must be classified in J2000");
  }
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

test("JPL true lunar nodes can be direct when the instantaneous node velocity is positive", () => {
  const chart = core.calculateNatalChart({
    date: "1985-06-15", time: "12:00", latitude: 0, longitude: 0, utcOffsetHours: 0
  });
  core.applyJplLunarNodes(chart, 48.058320, "NASA/JPL Horizons", 0.004555);
  for (const body of ["Severni lunin vozel", "Juzni lunin vozel"]) {
    const node = chart.positions.find(position => position.body === body);
    assert.ok(node.dailyMotionDeg > 0);
    assert.equal(node.retrograde, false);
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

test("lunar waxing direction and quarter phase follow the derivative of illuminated fraction", async () => {
  const originalFetch = global.fetch;
  async function calculate(sunVx) {
    global.fetch = async url => {
      const parsed = new URL(url);
      const command = parsed.searchParams.get("COMMAND") || "";
      let vector;
      if (command.includes("2060;")) {
        vector = { x: 1, y: 0, z: 0, vx: 0, vy: 0.01, vz: 0 };
      } else if (command.includes("10")) {
        // From the Moon, the Sun is at (0, 1), giving a quarter phase.
        vector = { x: 1, y: 1, z: 0, vx: sunVx, vy: 0, vz: 0 };
      } else if (command.includes("301")) {
        vector = { x: 1, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
      } else {
        vector = { x: 2, y: 0.5, z: 0, vx: 0, vy: 0.001, vz: 0 };
      }
      const result = "$$SOE\\n X = " + vector.x + " Y = " + vector.y + " Z = " + vector.z +
        "\\n VX = " + vector.vx + " VY = " + vector.vy + " VZ = " + vector.vz + "\\n$$EOE";
      return { ok: true, json: async () => ({ result }) };
    };
    const res = {
      statusCode: 200, body: null,
      setHeader() {},
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    await natalEphemerisApi.default({
      method: "GET",
      query: { datetime: "2000-01-01T12:00:00.000Z" }
    }, res);
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
    return res.body.moon;
  }
  try {
    const waxing = await calculate(-0.01);
    const waning = await calculate(0.01);
    assert.ok(Math.abs(waxing.illuminationFraction - 0.5) < 1e-12);
    assert.ok(Math.abs(waning.illuminationFraction - 0.5) < 1e-12);
    assert.ok(waxing.illuminationRatePerDay > 0);
    assert.ok(waning.illuminationRatePerDay < 0);
    assert.equal(waxing.waxing, true);
    assert.equal(waning.waxing, false);
    assert.equal(waxing.phase, "Prvi krajec");
    assert.equal(waning.phase, "Zadnji krajec");
  } finally {
    global.fetch = originalFetch;
  }
});
