import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function loadModule(path) {
  return import(pathToFileURL(resolve(process.cwd(), path)).href);
}
const core = await loadModule("assets/planetarium/js/natal-core.js");
const timezone = await loadModule("assets/planetarium/js/natal-timezone.js");
const timeScales = await loadModule("assets/planetarium/js/natal-timescales.js");
const eopData = await loadModule("assets/planetarium/js/natal-eop-data.js");
const iau = await loadModule("assets/planetarium/js/natal-iau.js");
const natalEphemerisApi = await loadModule("api/natal-ephemeris.js");
const natalWheel = await loadModule("assets/planetarium/js/natal-wheel.js");
const natalAspects = await loadModule("assets/planetarium/js/natal-aspects.js");
const natalAspectData = await loadModule("assets/planetarium/js/natal-aspect-data.js");
const natalInterpretations = await loadModule("assets/planetarium/js/natal-interpretations.js");

test("historical IANA offsets retain second precision and feed the natal UTC instant", () => {
  const paris = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "Europe/Paris");
  assert.equal(paris.selected.utcOffsetSeconds, 561);
  assert.equal(paris.selected.utc, "1890-01-01T11:50:39.000Z");
  assert.equal(paris.historicalTimeQuality, "best-effort-pre-1970");
  assert.match(paris.historicalTimeWarning, /pred letom 1970/);
  const parisChart = core.calculateNatalChart({
    date: "1890-01-01", time: "12:00", latitude: 48.8566, longitude: 2.3522,
    utcOffsetHours: paris.selected.utcOffsetHours
  });
  assert.equal(parisChart.utc, paris.selected.utc);

  const belize = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "America/Belize");
  assert.equal(belize.selected.utcOffsetSeconds, -21168);
  assert.equal(belize.selected.utc, "1890-01-01T17:52:48.000Z");
  assert.equal(belize.historicalTimeQuality, "best-effort-pre-1970");
  const belizeChart = core.calculateNatalChart({
    date: "1890-01-01", time: "12:00", latitude: 17.251, longitude: -88.759,
    utcOffsetHours: belize.selected.utcOffsetHours
  });
  assert.equal(belizeChart.utc, belize.selected.utc);
});

test("modern IANA civil-time resolution is not marked as historical best-effort", () => {
  const modern = timezone.resolveBirthLocalTime("2000-01-01", "12:00", "Europe/Paris");
  assert.equal(modern.historicalTimeQuality, "iana-civil-time-rules");
  assert.equal(modern.historicalTimeWarning, null);
});


test("IAU 1976 date-to-J2000 ecliptic transform matches independent ERFA reference", () => {
  // ERFA t_erfa_c.c / eraPmat76 reference matrix at JD 2450124.4999.
  // Expected coordinates below apply the transpose of that published matrix
  // to a zero-latitude ecliptic-of-date vector at longitude 123.456 degrees.
  const jd = 2450124.4999;
  const T = (jd - 2451545.0) / 36525;
  const epsDate = ((84381.448 - 46.8150*T - 0.00059*T*T + 0.001813*T*T*T) / 3600) * Math.PI / 180;
  const result = core.eclipticDateToJ2000(123.456, epsDate, T);
  assert.ok(Math.abs(result.longitude - 123.51032938576266) < 1e-8,
    "J2000 longitude must agree with the independent SOFA/ERFA matrix");
  assert.ok(Math.abs(result.latitude - (0.00039671276595633446)) < 1e-8,
    "J2000 latitude must retain the 3D precession component");
});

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

test("IAU lookup resolves the full 88-constellation sphere without gaps", () => {
  const symbols = new Set();
  for (let latitude = -90; latitude <= 90; latitude += 2) {
    for (let longitude = 0; longitude < 360; longitude += 2) {
      const result = iau.iauConstellationForEcliptic(longitude, latitude);
      assert.ok(result, "missing IAU constellation at ecliptic " + longitude + "°, " + latitude + "°");
      assert.match(result.symbol, /^[A-Z][A-Za-z]{1,2}$/);
      symbols.add(result.symbol);
    }
  }
  assert.equal(symbols.size, 88, "the lookup must cover all 88 IAU constellations");
  assert.equal(iau.iauConstellationForEcliptic(Number.NaN, 0), null);
  assert.equal(iau.iauConstellationForEcliptic(0, 91), null);
});

test("all natal positions and BLINKITA boundaries use the fixed J2000 ecliptic frame", () => {
  const chart = core.calculateNatalChart({
    date: "2026-12-22", time: "12:00", latitude: 46.0569, longitude: 14.5058, utcOffsetHours: 1
  });
  assert.equal(chart.coordinateModel.planetaryReferenceFrame, "J2000 mean ecliptic and equinox");
  assert.equal(chart.coordinateModel.houseBoundaryReferenceFrame, "J2000 mean ecliptic and equinox");
  assert.equal(chart.coordinateModel.localAnglesReferenceFrame, "J2000 mean ecliptic and equinox");
  for (const position of chart.positions) {
    assert.equal(position.constellation, core.constellationForLongitude(position.eclipticLongitude),
      position.body + " must be classified directly against fixed J2000 BLINKITA boundaries");
    const expectedIau = iau.iauConstellationForEcliptic(position.eclipticLongitude, position.eclipticLatitudeJ2000 ?? 0);
    assert.equal(position.astronomicalConstellation?.symbol, expectedIau?.symbol,
      position.body + " must use its J2000 vector for IAU classification");
    assert.equal(position.astronomicalConstellation?.name, expectedIau?.name,
      position.body + " must retain the official IAU constellation name");
  }
  for (const body of ["Ascendent", "Descendent", "Sredina neba", "Dno neba"]) {
    const position = chart.positions.find(item => item.body === body);
    assert.ok(Number.isFinite(position.eclipticLatitudeJ2000), body + " must retain transformed J2000 latitude");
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
  for (let index = 0; index < starts.length; index++) {
    const boundary = ((starts[index] % 360) + 360) % 360;
    const previous = expected[(index + expected.length - 1) % expected.length];
    assert.equal(core.constellationForLongitude(boundary - 0.001), previous,
      "longitude immediately before " + expected[index] + " must remain in " + previous);
    assert.equal(core.constellationForLongitude(boundary), expected[index],
      "the exact boundary must belong to " + expected[index]);
    assert.equal(core.constellationForLongitude(boundary + 0.001), expected[index],
      "longitude immediately after the boundary must remain in " + expected[index]);
  }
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

test("JPL endpoint preserves available vectors when one Horizons target fails", async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    const parsed = new URL(url);
    const command = parsed.searchParams.get("COMMAND") || "";
    if (command.includes("699")) {
      return { ok: false, status: 503, json: async () => ({}) };
    }
    const vector = command.includes("2060;")
      ? { x: 1, y: 0, z: 0, vx: 0, vy: 0.01, vz: 0 }
      : command.includes("10")
        ? { x: 1, y: 1, z: 0, vx: -0.01, vy: 0, vz: 0 }
        : { x: 1, y: 0, z: 0, vx: 0, vy: 0.01, vz: 0 };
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
  try {
    await natalEphemerisApi.default({
      method: "GET",
      query: { datetime: "2000-01-01T12:00:00.000Z" }
    }, res);
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
    assert.equal(res.body.partial, true);
    assert.ok(res.body.warnings.some(item => item.key === "Saturn"));
    assert.ok(res.body.moon);
    assert.ok(res.body.chiron);
    assert.ok(res.body.lunarNodes);
    assert.ok(res.body.planets.Jupiter);
    assert.equal(res.body.planets.Saturn, undefined);
  } finally {
    global.fetch = originalFetch;
  }
});

test("saved UTC birth instant remains authoritative independently of current IANA rules", () => {
  const original = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "Europe/Paris").selected;
  const restored = timezone.resolveSavedBirthInstant("1890-01-01", "12:00", original.utc);
  assert.equal(restored.utc, original.utc);
  assert.equal(restored.utcOffsetSeconds, original.utcOffsetSeconds);
  assert.equal(restored.utcOffsetHours, original.utcOffsetHours);
  const postgresTimestamp = timezone.resolveSavedBirthInstant("1890-01-01", "12:00", "1890-01-01T11:50:39+00:00");
  assert.equal(postgresTimestamp.utc, original.utc);
  assert.equal(postgresTimestamp.utcOffsetSeconds, original.utcOffsetSeconds);
  const chart = core.calculateNatalChart({
    date: "1890-01-01", time: "12:00", latitude: 48.8566, longitude: 2.3522,
    utcOffsetHours: restored.utcOffsetHours
  });
  assert.equal(chart.utc, original.utc);
});

test("saved UTC birth instant rejects mismatched or malformed local timestamps", () => {
  assert.throws(() => timezone.resolveSavedBirthInstant("1890-01-01", "12:00", "1889-12-31T21:00:00.000Z"), /ne ujema/);
  assert.throws(() => timezone.resolveSavedBirthInstant("1890-01-01", "12:00", "not-a-date"), /ni veljaven/);
});

test("historical IANA offsets preserve second-level local mean time", () => {
  const paris = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "Europe/Paris");
  assert.equal(paris.selected.utcOffsetSeconds, 561);
  assert.equal(paris.selected.utcOffsetMinutes, 9.35);
  assert.equal(paris.selected.utcOffsetHours, 561 / 3600);
  assert.equal(paris.selected.utc, "1890-01-01T11:50:39.000Z");
  const belize = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "America/Belize");
  assert.equal(belize.selected.utcOffsetSeconds, -21168);
  assert.equal(belize.selected.utc, "1890-01-01T17:52:48.000Z");
});

test("date-line time zones preserve the correct civil date and local angles", () => {
  const kiritimati = timezone.resolveBirthLocalTime("2024-01-01", "12:00", "Pacific/Kiritimati").selected;
  const pagoPago = timezone.resolveBirthLocalTime("2024-01-01", "12:00", "Pacific/Pago_Pago").selected;
  assert.equal(kiritimati.utcOffsetHours, 14);
  assert.equal(kiritimati.utc, "2023-12-31T22:00:00.000Z");
  assert.equal(pagoPago.utcOffsetHours, -11);
  assert.equal(pagoPago.utc, "2024-01-01T23:00:00.000Z");

  const east = core.calculateNatalChart({
    date: "2024-01-01", time: "12:00", latitude: 1.8721, longitude: -157.4278,
    utcOffsetHours: kiritimati.utcOffsetHours
  });
  const west = core.calculateNatalChart({
    date: "2024-01-01", time: "12:00", latitude: -14.2756, longitude: -170.702,
    utcOffsetHours: pagoPago.utcOffsetHours
  });
  assert.equal(east.utc, kiritimati.utc);
  assert.equal(west.utc, pagoPago.utc);
  for (const chart of [east, west]) {
    for (const name of ["Ascendent", "Sredina neba"]) {
      assert.ok(Number.isFinite(chart.positions.find(position => position.body === name).eclipticLongitude));
    }
  }
  assert.notEqual(
    east.positions.find(position => position.body === "Ascendent").eclipticLongitude,
    west.positions.find(position => position.body === "Ascendent").eclipticLongitude
  );
});

test("historical local mean time still produces finite local angles", () => {
  for (const [date, time, zone, latitude, longitude] of [
    ["1890-01-01", "12:00", "Europe/Paris", 48.8566, 2.3522],
    ["1890-01-01", "12:00", "America/Belize", 17.251, -88.759]
  ]) {
    const resolved = timezone.resolveBirthLocalTime(date, time, zone).selected;
    const chart = core.calculateNatalChart({
      date, time, latitude, longitude, utcOffsetHours: resolved.utcOffsetHours
    });
    assert.equal(chart.utc, resolved.utc);
    for (const name of ["Ascendent", "Descendent", "Sredina neba", "Dno neba"]) {
      assert.ok(Number.isFinite(chart.positions.find(position => position.body === name).eclipticLongitude));
    }
  }
});

test("resolved historical and repeated DST offsets reach the astronomy engine unchanged", () => {
  const paris = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "Europe/Paris").selected;
  const parisChart = core.calculateNatalChart({
    date: "1890-01-01", time: "12:00", latitude: 48.8566, longitude: 2.3522,
    utcOffsetHours: paris.utcOffsetHours
  });
  assert.equal(parisChart.utc, paris.utc);

  const belize = timezone.resolveBirthLocalTime("1890-01-01", "12:00", "America/Belize").selected;
  const belizeChart = core.calculateNatalChart({
    date: "1890-01-01", time: "12:00", latitude: 17.251, longitude: -88.759,
    utcOffsetHours: belize.utcOffsetHours
  });
  assert.equal(belizeChart.utc, belize.utc);

  const repeated = timezone.resolveBirthLocalTime("2024-10-27", "02:30", "Europe/Ljubljana");
  const first = core.calculateNatalChart({
    date: "2024-10-27", time: "02:30", latitude: 46.0569, longitude: 14.5058,
    utcOffsetHours: repeated.candidates[0].utcOffsetHours
  });
  const second = core.calculateNatalChart({
    date: "2024-10-27", time: "02:30", latitude: 46.0569, longitude: 14.5058,
    utcOffsetHours: repeated.candidates[1].utcOffsetHours
  });
  assert.equal(first.utc, repeated.candidates[0].utc);
  assert.equal(second.utc, repeated.candidates[1].utc);
  assert.notEqual(first.utc, second.utc);
});


test("planetary positions are geocentric and independent of observer location", () => {
  const input = { date: "2000-01-01", time: "12:00", utcOffsetHours: 0 };
  const locations = [
    core.calculateNatalChart({ ...input, latitude: 0, longitude: 0 }),
    core.calculateNatalChart({ ...input, latitude: 46.0569, longitude: 14.5058 }),
    core.calculateNatalChart({ ...input, latitude: 70, longitude: 18.9 })
  ];
  const angleNames = new Set(["Ascendent", "Descendent", "Sredina neba", "Dno neba"]);
  const reference = new Map(locations[0].positions.map(position => [position.body, position]));
  for (const chart of locations) {
    assert.equal(chart.utc, locations[0].utc);
    assert.equal(chart.coordinateModel.planetaryCenter, "Earth geocenter");
    assert.equal(chart.coordinateModel.planetaryPositionType, "geometric");
    assert.equal(chart.coordinateModel.topocentricLunarParallaxApplied, false);
    for (const position of chart.positions) {
      if (angleNames.has(position.body)) continue;
      assert.equal(position.eclipticLongitude, reference.get(position.body).eclipticLongitude,
        position.body + " must not change with observer location");
      assert.equal(position.dailyMotionDeg, reference.get(position.body).dailyMotionDeg,
        position.body + " daily motion must not change with observer location");
    }
  }
  const ascendants = locations.map(chart => chart.positions.find(position => position.body === "Ascendent").eclipticLongitude);
  const midheavens = locations.map(chart => chart.positions.find(position => position.body === "Sredina neba").eclipticLongitude);
  assert.equal(new Set(ascendants.map(value => value.toFixed(6))).size, locations.length);
  assert.equal(new Set(midheavens.map(value => value.toFixed(6))).size, locations.length);
});


test("local angles remain defined near the poles and reject the exact geographic poles", () => {
  const input = { date: "2026-12-22", time: "12:00", utcOffsetHours: 0, longitude: 17.5 };
  for (const latitude of [-89.9, -80, -66.56, 66.56, 80, 89.9]) {
    const chart = core.calculateNatalChart({ ...input, latitude });
    const positions = new Map(chart.positions.map(position => [position.body, position.eclipticLongitude]));
    for (const name of ["Ascendent", "Descendent", "Sredina neba", "Dno neba"]) {
      assert.ok(Number.isFinite(positions.get(name)), name + " must be finite at latitude " + latitude);
    }
    const antipodalError = (a, b) => Math.abs(Math.abs(((b - a + 540) % 360) - 180) - 180);
    assert.ok(antipodalError(positions.get("Ascendent"), positions.get("Descendent")) < 1e-8,
      "Descendent must be opposite Ascendent at latitude " + latitude);
    assert.ok(antipodalError(positions.get("Sredina neba"), positions.get("Dno neba")) < 1e-8,
      "IC must be opposite MC at latitude " + latitude);
  }
  assert.throws(() => core.calculateNatalChart({ ...input, latitude: 90 }), /geografskem polu/);
  assert.throws(() => core.calculateNatalChart({ ...input, latitude: -90 }), /geografskem polu/);
});


test("Ascendant solver captures a horizon crossing exactly on its half-degree sample", () => {
  // At J2000 noon GMST is 280.46061837°. This longitude makes local
  // sidereal time exactly 90°, placing the eastern ecliptic crossing at 180°.
  const chart = core.calculateNatalChart({
    date: "2000-01-01",
    time: "12:00",
    latitude: 0,
    longitude: 169.53938163,
    utcOffsetHours: 0,
    dut1Seconds: 0
  });
  const ascendant = chart.positions.find(position => position.body === "Ascendent");
  assert.ok(Number.isFinite(ascendant.eclipticLongitude));
  assert.ok(Math.abs(((ascendant.eclipticLongitude - 180 + 540) % 360) - 180) < 1e-7,
    "the eastern horizon intersection at 180° must not be skipped");
});


test("time-scale conversion separates modern UTC, UT1, TT and TDB", () => {
  const modern = timeScales.resolveAstronomicalTimeScales("2026-12-24T12:00:00Z");
  assert.ok(Math.abs(modern.ttMinusUtcSeconds - 69.184) < 1e-9);
  assert.equal(modern.dut1Seconds, 0);
  assert.ok(Math.abs((modern.jdTt - modern.jdUtc)*86400 - 69.184) < 0.001, "computed TT−UTC=" + ((modern.jdTt - modern.jdUtc)*86400));
  assert.ok(Math.abs((modern.jdTdb - modern.jdTt)*86400) < 0.002);

  const withDut1 = timeScales.resolveAstronomicalTimeScales("2026-12-24T12:00:00Z", 0.5);
  assert.ok(Math.abs((withDut1.jdUt1 - modern.jdUt1)*86400 - 0.5) < 0.001);
  assert.equal(withDut1.jdTt, modern.jdTt);
  assert.throws(() => timeScales.resolveAstronomicalTimeScales("2026-12-24T12:00:00Z", 1), /DUT1/);
});

test("bundled IERS EOP series expose measured C01 and C04 coverage", () => {
  assert.equal(eopData.EOP_DATA_METADATA.c01.records, eopData.C01_EOP_RECORDS.length);
  assert.equal(eopData.EOP_DATA_METADATA.c04.records, eopData.C04_EOP_RECORDS.length);
  assert.ok(eopData.C01_EOP_RECORDS.length > 1000);
  assert.ok(eopData.C04_EOP_RECORDS.length > 20000);
  assert.ok(eopData.C01_EOP_RECORDS[0][0] > 35400);
  assert.ok(eopData.C04_EOP_RECORDS[0][0] === 37665);
});

test("IERS interpolation is linear, uncertainty-aware and refuses extrapolation", () => {
  const rows = [[100, 1, 0.2], [110, 3, 0.4]];
  const exact = timeScales.interpolateEopSeries(rows, 100);
  assert.equal(exact.value, 1);
  const middle = timeScales.interpolateEopSeries(rows, 105);
  assert.equal(middle.value, 2);
  assert.ok(Math.abs(middle.uncertaintySeconds - Math.hypot(0.1,0.2)) < 1e-12);
  assert.equal(timeScales.interpolateEopSeries(rows, 99), null);
  assert.equal(timeScales.interpolateEopSeries(rows, 105, 5), null);
});

test("IERS C01 supplies observed UT1−TAI for 1956 and C04 supplies daily DUT1 for 1962", () => {
  const c01 = timeScales.resolveAstronomicalTimeScales("1956-01-01T08:26:52.8Z");
  assert.equal(c01.eopSeries, "IERS C01 IAU2000");
  assert.ok(Math.abs(c01.deltaTSeconds - 31.331) < 1e-6);
  assert.equal(c01.uncertaintySeconds, 0.003);

  const c04 = timeScales.resolveAstronomicalTimeScales("1962-01-01T00:00:00Z");
  assert.equal(c04.eopSeries, "IERS 20u24 C04 IAU2000A");
  assert.equal(c04.dut1Method, "iers-c04");
  assert.ok(Math.abs(c04.dut1Seconds - 0.0326338) < 1e-9);
  assert.equal(c04.uncertaintySeconds, 0.002);
});

test("IERS C04 supplies the measured 2017 DUT1 at the leap-second boundary", () => {
  const result = timeScales.resolveAstronomicalTimeScales("2017-01-01T00:00:00Z");
  assert.ok(Math.abs(result.dut1Seconds - 0.591287) < 1e-9);
  assert.ok(Math.abs(result.deltaTSeconds - 68.592713) < 1e-6);
  assert.equal(result.dut1Method, "iers-c04");
});

test("dates beyond frozen IERS coverage are explicitly marked as assumed DUT1", () => {
  const result = timeScales.resolveAstronomicalTimeScales("2026-12-24T12:00:00Z");
  assert.equal(result.dut1Seconds, 0);
  assert.equal(result.dut1Method, "assumed-zero-outside-frozen-IERS-coverage");
  assert.equal(result.uncertaintySeconds, null);
});

test("pre-UTC historical dates expose Delta-T without mislabelling it as TT−UTC", () => {
  const historical = timeScales.resolveAstronomicalTimeScales("1890-01-01T12:00:00Z");
  assert.equal(historical.dut1Seconds, null);
  assert.ok(historical.deltaTSeconds > -7 && historical.deltaTSeconds < -5,
    "1890 historical Delta-T estimate should be around minus six seconds");
  assert.equal(historical.ttMinusUtcSeconds, null);
  assert.equal(historical.utcRegime, "pre-utc-civil-label");
  assert.equal(historical.inputTimestampSemantics, "proleptic-UTC-label-for-reconstructed-UT1-like-instant");
  assert.equal(historical.jdUt1, historical.jdUtc);
  assert.ok(historical.jdTt < historical.jdUt1);
});

test("IERS C01 UT1−TAI observations can anchor pre-1961 TT and UT1", () => {
  const observed = timeScales.resolveAstronomicalTimeScales("1956-01-01T00:00:00Z", {
    ut1MinusTaiSeconds: 0.853,
    uncertaintySeconds: 0.003
  });
  assert.ok(Math.abs(observed.deltaTSeconds - 31.331) < 1e-6);
  assert.equal(observed.uncertaintySeconds, 0.003);
  assert.equal(observed.source, "supplied IERS C01 UT1−TAI observation");
  assert.ok(Math.abs((observed.jdTt - observed.jdUt1)*86400 - 31.331) < 0.001);
});

test("natal chart uses observed historical DUT1 from IERS C01 when available", () => {
  const chart = core.calculateNatalChart({
    date: "1961-01-01", time: "12:00", latitude: 46.0569, longitude: 14.5058, utcOffsetHours: 0
  });
  assert.equal(chart.timeScales.utcRegime, "historical-utc");
  assert.equal(chart.timeScales.dut1Method, "iers-c01-derived");
  assert.equal(chart.timeScales.eopSeries, "IERS C01 IAU2000");
  assert.ok(Math.abs(chart.timeScales.dut1Seconds) < 0.9);
});

test("BIPM historical UTC frequency formulas include the 1961 rate and step changes", () => {
  const jan = timeScales.historicalTaiMinusUtcSeconds(Date.parse("1961-01-01T00:00:00Z"));
  const beforeStep = timeScales.historicalTaiMinusUtcSeconds(Date.parse("1961-07-31T23:59:59Z"));
  const afterStep = timeScales.historicalTaiMinusUtcSeconds(Date.parse("1961-08-01T00:00:00Z"));
  assert.ok(Math.abs(jan - 1.422818) < 1e-9);
  assert.ok(beforeStep - afterStep > 0.049 && beforeStep - afterStep < 0.051);
  const historical = timeScales.resolveAstronomicalTimeScales("1961-01-01T00:00:00Z");
  assert.equal(historical.utcRegime, "historical-utc");
  assert.equal(historical.inputTimestampSemantics, "historical-UTC-label-with-frequency-adjustments");
  assert.ok(Math.abs(historical.ttMinusUtcSeconds - 33.606818) < 1e-6);
});

test("modern UTC conversion accepts supplied DUT1 and keeps TT independent", () => {
  const result = timeScales.resolveAstronomicalTimeScales("2017-01-01T00:00:00Z", {
    dut1Seconds: 0.59127
  });
  assert.ok(Math.abs(result.deltaTSeconds - 68.59273) < 1e-6);
  assert.ok(Math.abs((result.jdUt1 - result.jdUtc)*86400 - 0.59127) < 0.001);
  assert.equal(result.ttMinusUtcSeconds, 69.184);
});

test("DUT1 changes local angles without changing geocentric planetary positions", () => {
  const input = { date: "2026-12-24", time: "12:00", latitude: 46.0569, longitude: 14.5058, utcOffsetHours: 0 };
  const nominal = core.calculateNatalChart(input);
  const corrected = core.calculateNatalChart({ ...input, dut1Seconds: 0.5 });
  const a = new Map(nominal.positions.map(position => [position.body, position.eclipticLongitude]));
  const b = new Map(corrected.positions.map(position => [position.body, position.eclipticLongitude]));
  assert.equal(a.get("Sonce"), b.get("Sonce"));
  assert.equal(a.get("Luna"), b.get("Luna"));
  const angleShift = Math.abs(((b.get("Ascendent") - a.get("Ascendent") + 540) % 360) - 180);
  assert.ok(angleShift > 0.0005 && angleShift < 0.01,
    "half a second of DUT1 should shift the Ascendant; observed shift=" + angleShift + "°, DUT1=" + corrected.timeScales.dut1Seconds);
  assert.equal(corrected.timeScales.dut1Seconds, 0.5);
});


test("time-scale model is continuous across the 1972 UTC transition and retains 2017 leap-second offset", () => {
  const beforeUtc = timeScales.resolveAstronomicalTimeScales("1971-12-31T23:59:00Z");
  const afterUtc = timeScales.resolveAstronomicalTimeScales("1972-01-01T00:00:00Z");
  assert.ok(Math.abs(beforeUtc.ttMinusUtcSeconds - 42.184) < 0.2,
    "late-1971 Delta-T estimate should meet the 1972 TT−UTC offset within 0.2 s");
  assert.equal(afterUtc.ttMinusUtcSeconds, 42.184);
  const start2017 = timeScales.resolveAstronomicalTimeScales("2017-01-01T00:00:00Z");
  assert.equal(start2017.ttMinusUtcSeconds, 69.184);
  assert.equal(start2017.inputTimestampSemantics, "modern-UTC-label");
});
