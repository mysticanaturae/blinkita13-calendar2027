/**
 * BLINKITA 13 · historical local-time resolver
 *
 * Resolves a civil birth date/time in an IANA time zone to a UTC instant.
 * Detects nonexistent clock times during DST spring-forward and repeated
 * clock times during DST fall-back. For repeated times, returns both valid
 * instants and marks the earlier instant as the default selection.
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
function offsetMinutesAt(utcMs, timeZone) {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone, timeZoneName: "shortOffset", hour: "2-digit", minute: "2-digit"
  }).formatToParts(new Date(utcMs)).find(item => item.type === "timeZoneName")?.value || "GMT";
  if (part === "GMT" || part === "UTC") return 0;
  const match = part.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) throw new Error("Zgodovinskega UTC odmika za ta časovni pas ni mogoče določiti.");
  return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] || 0));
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
    offsets.add(offsetMinutesAt(localAsUtc + delta * 3600000, timeZone));
  }
  const matches = [...offsets]
    .map(offsetMinutes => ({ offsetMinutes, utcMs: localAsUtc - offsetMinutes * 60000 }))
    .filter(candidate => {
      const local = localParts(candidate.utcMs, timeZone);
      return local.year === year && local.month === month && local.day === day &&
        local.hour === hour && local.minute === minute;
    })
    .sort((a, b) => a.utcMs - b.utcMs);
  if (!matches.length) throw new Error("Ta lokalna ura zaradi premika ure ni obstajala. Preveri uro rojstva.");
  return {
    timeZone,
    ambiguous: matches.length > 1,
    candidates: matches.map(candidate => ({
      utc: new Date(candidate.utcMs).toISOString(),
      utcOffsetMinutes: candidate.offsetMinutes,
      utcOffsetHours: candidate.offsetMinutes / 60
    })),
    selected: {
      utc: new Date(matches[0].utcMs).toISOString(),
      utcOffsetMinutes: matches[0].offsetMinutes,
      utcOffsetHours: matches[0].offsetMinutes / 60
    },
    selectionRule: matches.length > 1 ? "earlier-instant" : "unique"
  };
}
