import { C01_EOP_RECORDS, C04_EOP_RECORDS, EOP_DATA_METADATA } from "./natal-eop-data.js";
// BLINKITA 13 · astronomical time-scale conversion.
// UTC before 1972 is not a uniform, integer-offset scale. This module keeps
// civil labels, UT1 and TT distinct and accepts measured EOP values when
// available. Historical polynomial fallbacks are explicitly identified.
const DAY_MS = 86400000;
const SECONDS_PER_DAY = 86400;
const JD_UNIX_EPOCH = 2440587.5;
const LEAP_SECONDS = [["1972-01-01",10],["1972-07-01",11],["1973-01-01",12],["1974-01-01",13],["1975-01-01",14],["1976-01-01",15],["1977-01-01",16],["1978-01-01",17],["1979-01-01",18],["1980-01-01",19],["1981-07-01",20],["1982-07-01",21],["1983-07-01",22],["1985-07-01",23],["1988-01-01",24],["1990-01-01",25],["1991-01-01",26],["1992-07-01",27],["1993-07-01",28],["1994-07-01",29],["1996-01-01",30],["1997-07-01",31],["1999-01-01",32],["2006-01-01",33],["2009-01-01",34],["2012-07-01",35],["2015-07-01",36],["2017-01-01",37]];

// BIPM historical UTC frequency offsets and steps. MJD references and rates
// follow the published TAI-UTC expressions; 1972-01-01 starts integral UTC.
const HISTORICAL_UTC = [
  ["1961-01-01","1961-08-01",1.4228180,37300,0.001296],
  ["1961-08-01","1962-01-01",1.3728180,37300,0.001296],
  ["1962-01-01","1963-11-01",1.8458580,37665,0.0011232],
  ["1963-11-01","1964-01-01",1.9458580,37665,0.0011232],
  ["1964-01-01","1964-04-01",3.2401300,38761,0.001296],
  ["1964-04-01","1964-09-01",3.3401300,38761,0.001296],
  ["1964-09-01","1965-01-01",3.4401300,38761,0.001296],
  ["1965-01-01","1965-03-01",3.5401300,38761,0.001296],
  ["1965-03-01","1965-07-01",3.6401300,38761,0.001296],
  ["1965-07-01","1965-09-01",3.7401300,38761,0.001296],
  ["1965-09-01","1966-01-01",3.8401300,38761,0.001296],
  ["1966-01-01","1968-02-01",4.3131700,39126,0.002592],
  ["1968-02-01","1972-01-01",4.2131700,39126,0.002592]
];

export function deltaTSeconds(year) {
  const y = year;
  if (y < 1600 || y >= 1972) throw new Error("Za datum pred letom 1600 časovna skala TT zahteva ločen zgodovinski model.");
  if (y < 1700) { const t = y - 1600; return 120 - 0.9808*t - 0.01532*t*t + t*t*t/7129; }
  if (y < 1800) { const t = y - 1700; return 8.83 + 0.1603*t - 0.0059285*t*t + 0.00013336*t*t*t - t*t*t*t/1174000; }
  if (y < 1860) { const t = y - 1800; return 13.72 - 0.332447*t + 0.0068612*t*t + 0.0041116*t*t*t - 0.00037436*t**4 + 0.0000121272*t**5 - 0.0000001699*t**6 + 0.000000000875*t**7; }
  if (y < 1900) { const t = y - 1860; return 7.62 + 0.5737*t - 0.251754*t*t + 0.01680668*t**3 - 0.0004473624*t**4 + t**5/233174; }
  if (y < 1920) { const t = y - 1900; return -2.79 + 1.494119*t - 0.0598939*t*t + 0.0061966*t**3 - 0.000197*t**4; }
  if (y < 1941) { const t = y - 1920; return 21.20 + 0.84493*t - 0.076100*t*t + 0.0020936*t**3; }
  if (y < 1961) { const t = y - 1950; return 29.07 + 0.407*t - t*t/233 + t**3/2547; }
  const t = y - 1975;
  return 45.45 + 1.067*t - t*t/260 - t**3/718;
}

export function historicalTaiMinusUtcSeconds(utcMs) {
  if (!Number.isFinite(utcMs)) throw new Error("Neveljaven trenutek za zgodovinsko TAI−UTC pretvorbo.");
  const effective = new Date(utcMs).toISOString().slice(0,10);
  for (const [start,end,base,referenceMjd,rate] of HISTORICAL_UTC) {
    if (effective >= start && effective < end) {
      const mjd = utcMs / DAY_MS + 40587;
      return base + (mjd - referenceMjd) * rate;
    }
  }
  return null;
}

export function interpolateEopSeries(records, mjd, maxGapDays = 40) {
  if (!Array.isArray(records) || !Number.isFinite(mjd) || !Number.isFinite(maxGapDays) || maxGapDays <= 0) return null;
  if (!records.length || mjd < records[0][0] || mjd > records[records.length - 1][0]) return null;
  let low = 0, high = records.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const row = records[mid];
    if (row[0] === mjd) return { mjd, value: row[1], uncertaintySeconds: row[2], lowerMjd: row[0], upperMjd: row[0] };
    if (row[0] < mjd) low = mid + 1;
    else high = mid - 1;
  }
  const a = records[high], b = records[low];
  if (!a || !b || b[0] - a[0] > maxGapDays) return null;
  const fraction = (mjd - a[0]) / (b[0] - a[0]);
  const value = a[1] + (b[1] - a[1]) * fraction;
  const uncertaintySeconds = Math.hypot((1 - fraction) * a[2], fraction * b[2]);
  return { mjd, value, uncertaintySeconds, lowerMjd: a[0], upperMjd: b[0] };
}

function c01At(mjd) {
  return interpolateEopSeries(C01_EOP_RECORDS, mjd, 40);
}
function c04At(mjd) {
  return interpolateEopSeries(C04_EOP_RECORDS, mjd, 1.5);
}
function modernTaiMinusUtc(utcMs) {
  let offset = null;
  for (const [effective, seconds] of LEAP_SECONDS) {
    if (utcMs >= Date.parse(effective + "T00:00:00Z")) offset = seconds;
    else break;
  }
  return offset;
}

function tdbMinusTtSeconds(jdTt) {
  const g = (357.53 + 0.9856003*(jdTt - 2451545)) * Math.PI / 180;
  return 0.001657*Math.sin(g) + 0.000022*Math.sin(2*g);
}

/**
 * Resolve astronomical scales for a civil/GMT-like timestamp.
 * Numeric second argument remains backward compatible as DUT1. Object form:
 * { dut1Seconds, ut1MinusTaiSeconds, uncertaintySeconds }.
 * Bundled IERS C04 daily UT1−UTC is preferred from 1962; C01 UT1−TAI
 * observations cover the earlier measured interval and bridge later C04 gaps.
 * Outside the frozen IERS coverage, the result explicitly marks its fallback.
 */
export function resolveAstronomicalTimeScales(utcDate, input = null) {
  const utcMs = utcDate instanceof Date ? utcDate.getTime() : Date.parse(utcDate);
  if (!Number.isFinite(utcMs)) throw new Error("Neveljaven časovni trenutek za astronomski izračun.");
  const options = typeof input === "number" ? { dut1Seconds: input } : (input || {});
  const suppliedDut1 = options.dut1Seconds;
  const suppliedUt1MinusTai = options.ut1MinusTaiSeconds;
  if (suppliedDut1 != null && (!Number.isFinite(suppliedDut1) || Math.abs(suppliedDut1) > 0.9)) {
    throw new Error("DUT1 mora biti med −0,9 in +0,9 sekunde.");
  }
  if (suppliedUt1MinusTai != null && !Number.isFinite(suppliedUt1MinusTai)) {
    throw new Error("UT1−TAI mora biti končno število.");
  }

  const jdUtc = utcMs / DAY_MS + JD_UNIX_EPOCH;
  const mjd = utcMs / DAY_MS + 40587;
  const date = new Date(utcMs);
  const calendarYear = date.getUTCFullYear();
  const year = calendarYear + (utcMs - Date.UTC(calendarYear,0,1)) /
    (Date.UTC(calendarYear+1,0,1) - Date.UTC(calendarYear,0,1));
  const c01 = c01At(mjd);
  const c04 = c04At(mjd);
  let jdUt1, jdTt, ttMinusUtcSeconds = null, deltaT;
  let dut1Seconds = null, ut1MinusTaiSeconds = null;
  let dut1Method = "not-applicable", timeScaleSource, utcRegime;
  let uncertaintySeconds = Number.isFinite(options.uncertaintySeconds) ? options.uncertaintySeconds : null;
  let eopSeries = null;

  if (year < 1961) {
    utcRegime = "pre-utc-civil-label";
    jdUt1 = jdUtc;
    if (suppliedUt1MinusTai != null) {
      ut1MinusTaiSeconds = suppliedUt1MinusTai;
      deltaT = 32.184 - ut1MinusTaiSeconds;
      timeScaleSource = "supplied IERS C01 UT1−TAI observation";
    } else if (c01) {
      ut1MinusTaiSeconds = c01.value;
      deltaT = 32.184 - ut1MinusTaiSeconds;
      uncertaintySeconds ??= c01.uncertaintySeconds;
      eopSeries = "IERS C01 IAU2000";
      timeScaleSource = "IERS C01 observed UT1−TAI";
    } else {
      deltaT = deltaTSeconds(year);
      timeScaleSource = "Espenak-Meeus historical Delta-T estimate; civil label treated as UT1";
    }
    jdTt = jdUt1 + deltaT / SECONDS_PER_DAY;
    dut1Method = "not-defined-for-this-regime";
  } else {
    utcRegime = year < 1972 ? "historical-utc" : "modern-utc";
    const taiMinusUtc = year < 1972
      ? historicalTaiMinusUtcSeconds(utcMs)
      : modernTaiMinusUtc(utcMs);
    if (taiMinusUtc == null) throw new Error("Za datum ni na voljo ustrezne zgodovinske TAI−UTC vrednosti.");
    ttMinusUtcSeconds = taiMinusUtc + 32.184;

    if (suppliedDut1 != null) {
      dut1Seconds = suppliedDut1;
      dut1Method = "supplied";
      timeScaleSource = "supplied DUT1 + official UTC/TAI history";
    } else if (c04) {
      dut1Seconds = c04.value;
      uncertaintySeconds ??= c04.uncertaintySeconds;
      dut1Method = "iers-c04";
      eopSeries = EOP_DATA_METADATA.c04.series;
      timeScaleSource = "IERS EOP 20u24 C04 measured UT1−UTC";
    } else if (c01) {
      dut1Seconds = c01.value + taiMinusUtc;
      uncertaintySeconds ??= c01.uncertaintySeconds;
      dut1Method = "iers-c01-derived";
      eopSeries = EOP_DATA_METADATA.c01.series;
      timeScaleSource = "IERS EOP C01 measured UT1−TAI converted with historical TAI−UTC";
    } else {
      dut1Seconds = 0;
      dut1Method = "assumed-zero-outside-frozen-IERS-coverage";
      timeScaleSource = "official UTC/TAI history; DUT1 unavailable in bundled IERS coverage";
    }
    deltaT = ttMinusUtcSeconds - dut1Seconds;
    jdUt1 = jdUtc + dut1Seconds / SECONDS_PER_DAY;
    jdTt = jdUtc + ttMinusUtcSeconds / SECONDS_PER_DAY;
  }

  const inputTimestampSemantics = utcRegime === "pre-utc-civil-label"
    ? "proleptic-UTC-label-for-reconstructed-UT1-like-instant"
    : utcRegime === "historical-utc"
      ? "historical-UTC-label-with-frequency-adjustments"
      : "modern-UTC-label";

  const tdbMinusTt = tdbMinusTtSeconds(jdTt);
  const jdTdb = jdTt + tdbMinusTt / SECONDS_PER_DAY;
  const computedDeltaT = (jdTt - jdUt1) * SECONDS_PER_DAY;
  return {
    jdUtc, jdUt1, jdTt, jdTdb, mjd,
    utcRegime,
    inputTimestampSemantics,
    dut1Seconds,
    dut1Method,
    ut1MinusTaiSeconds,
    deltaTSeconds: deltaT ?? computedDeltaT,
    ttMinusUtcSeconds,
    tdbMinusTtSeconds: tdbMinusTt,
    uncertaintySeconds,
    eopSeries,
    source: timeScaleSource
  };
}
