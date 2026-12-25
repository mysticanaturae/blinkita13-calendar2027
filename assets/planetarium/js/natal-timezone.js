/**
 * BLINKITA 13 · historical local-time resolver
 *
 * Resolves a civil birth date/time in an IANA time zone to a UTC instant.
 * Preserves historical second-level UTC offsets, detects nonexistent clock
 * times during DST spring-forward, and exposes both instants during fall-back.
 */
function parseDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) throw new Error("Vnesi veljaven datum rojstva.");
  const [year, month, day] = date.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error("Vnesi veljaven datum rojstva.");
  }
  return { year, month, day };
}
function parseTime(time) {
  if (!/^\d{2}:\d{2}$/.test(time || "")) throw new Error("Vnesi veljavno lokalno uro rojstva.");
  const [hour, minute] = time.split(":").map(Number);
  if (hour > 23 || minute > 59) throw new Error("Vnesi veljavno lokalno uro rojstva.");
  return { hour, minute };
}
function offsetSecondsAt(utcMs, timeZone) {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone, timeZoneName: "shortOffset", hour: "2-digit", minute: "2-digit"
  }).formatToParts(new Date(utcMs)).find(item => item.type === "timeZoneName")?.value || "GMT";
  if (part === "GMT" || part === "UTC") return 0;
  const match = part.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
  if (!match) throw new Error("Zgodovinskega UTC odmika za ta časovni pas ni mogoče določiti.");
  const seconds = Number(match[2]) * 3600 + Number(match[3] || 0) * 60 + Number(match[4] || 0);
  return (match[1] === "-" ? -1 : 1) * seconds;
}
function localParts(utcMs, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(utcMs));
  return Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
}
export function resolveBirthLocalTime(date, time, timeZone) {
  const { year, month, day } = parseDate(date);
  const { hour, minute } = parseTime(time);
  if (!timeZone || typeof timeZone !== "string") throw new Error("Izberi veljaven časovni pas rojstnega kraja.");
  try { new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date(0)); }
  catch { throw new Error("Časovni pas rojstnega kraja ni veljaven."); }
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offsets = new Set();
  for (let delta = -36; delta <= 36; delta += 3) {
    offsets.add(offsetSecondsAt(localAsUtc + delta * 3600000, timeZone));
  }
  const matches = [...offsets]
    .map(offsetSeconds => ({ offsetSeconds, utcMs: localAsUtc - offsetSeconds * 1000 }))
    .filter(candidate => {
      const local = localParts(candidate.utcMs, timeZone);
      return local.year === year && local.month === month && local.day === day &&
        local.hour === hour && local.minute === minute;
    })
    .sort((a, b) => a.utcMs - b.utcMs);
  if (!matches.length) throw new Error("Ta lokalna ura zaradi premika ure ni obstajala. Preveri uro rojstva.");
  return {
    timeZone,
    // IANA documents pre-1970 civil-time history as incomplete and sometimes
    // location-specific. Preserve the computed offset, but expose that limit.
    historicalTimeQuality: year < 1970 ? "best-effort-pre-1970" : "iana-civil-time-rules",
    historicalTimeWarning: year < 1970
      ? "Rojstni datum je pred letom 1970. Zgodovinski časovni pasovi v zbirki IANA so za to obdobje lahko nepopolni ali krajevno neustrezni; preveri uro in takrat uporabljeni krajevni časovni standard v rojstnem zapisu."
      : null,
    ambiguous: matches.length > 1,
    candidates: matches.map(candidate => ({
      utc: new Date(candidate.utcMs).toISOString(),
      utcOffsetSeconds: candidate.offsetSeconds,
      utcOffsetMinutes: candidate.offsetSeconds / 60,
      utcOffsetHours: candidate.offsetSeconds / 3600
    })),
    selected: {
      utc: new Date(matches[0].utcMs).toISOString(),
      utcOffsetSeconds: matches[0].offsetSeconds,
      utcOffsetMinutes: matches[0].offsetSeconds / 60,
      utcOffsetHours: matches[0].offsetSeconds / 3600
    },
    selectionRule: matches.length > 1 ? "earlier-instant" : "unique"
  };
}


/**
 * Reconstruct the fixed offset implied by a saved UTC instant and its original
 * local civil date/time. Current IANA rules are deliberately not consulted.
 */
export function resolveSavedBirthInstant(date, time, utcIso) {
  const { year, month, day } = parseDate(date);
  const { hour, minute } = parseTime(time);
  if (typeof utcIso !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(utcIso)) {
    throw new Error("Shranjeni UTC-trenutek rojstva ni veljaven.");
  }
  const utcMs = Date.parse(utcIso);
  if (!Number.isFinite(utcMs)) throw new Error("Shranjeni UTC-trenutek rojstva ni veljaven.");
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offsetSeconds = Math.round((localAsUtc - utcMs) / 1000);
  if (Math.abs(offsetSeconds) > 14 * 3600 || localAsUtc - offsetSeconds * 1000 !== utcMs) {
    throw new Error("Shranjeni UTC-trenutek se ne ujema z lokalnim datumom in uro rojstva.");
  }
  return {
    utc: new Date(utcMs).toISOString(),
    utcOffsetSeconds: offsetSeconds,
    utcOffsetMinutes: offsetSeconds / 60,
    utcOffsetHours: offsetSeconds / 3600
  };
}
