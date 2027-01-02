const { getAuthenticatedUser } = require("./supabase");
const { getActiveProfileForApp } = require("./multiverse-profiles");

function config() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase server environment is not configured");
  return { url: url.replace(/\/$/, ""), serviceKey };
}
async function rest(path, options = {}) {
  const { url, serviceKey } = config();
  const response = await fetch(url + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.message || "Galactic participation database request failed");
    error.status = response.status === 409 ? 409 : 500;
    if (body?.code === "23505") {
      error.status = 409;
      error.message = "Tvoj račun že ima aktivno prijavo. Osveži stran in preveri stanje sodelovanja.";
    }
    throw error;
  }
  return body;
}
const DAY_NAMES = ["Imix","Ik’","Akbal","Kan","Chicchan","Cimi","Manik’","Lamat","Muluc","Oc","Chuen","Eb","Ben","Ix","Men","Cib","Caban","Etznab","Cauac","Ahau"];
const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
function birthEnergyFromDate(value) {
  const date = String(value || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const error = new Error("V MY STAR ORIGIN izberi veljaven rojstni profil.");
    error.status = 400; throw error;
  }
  const [year, month, day] = date.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    const error = new Error("Rojstni datum v izbranem profilu ni veljaven.");
    error.status = 400; throw error;
  }
  const julianDayNumber = Math.floor(timestamp / 86400000) + 2440588;
  const elapsedDays = julianDayNumber - 584283;
  return (mod(elapsedDays + 3, 13) + 1) + " " + DAY_NAMES[mod(elapsedDays + 19, 20)];
}
function summarizeGalacticParticipants(rows) {
  const activeRows = (rows || []).filter(row => row && row.is_active !== false && row.energy_code);
  const participantsByEnergy = activeRows.reduce((counts, row) => {
    counts[row.energy_code] = (counts[row.energy_code] || 0) + 1;
    return counts;
  }, {});
  const energies = Object.keys(participantsByEnergy);
  const recentCreators = activeRows
    .filter(row => row.show_public_name === true && typeof row.creator_display_name === "string" && row.creator_display_name.trim())
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 100)
    .map(row => ({
      display_name: row.creator_display_name.trim(),
      energy_code: row.energy_code,
      created_at: row.created_at || null
    }));
  return {
    total_participants: activeRows.length,
    total_represented: energies.length,
    remaining: Math.max(0, 260 - energies.length),
    represented_energies: energies,
    participants_by_energy: participantsByEnergy,
    recent_creators: recentCreators
  };
}
async function getGalacticParticipationSummary() {
  const query = new URLSearchParams({
    select: "energy_code,is_active,created_at,creator_display_name,show_public_name",
    is_active: "eq.true",
    order: "created_at.desc"
  });
  const rows = await rest("galactic_butterfly_participants?" + query);
  return summarizeGalacticParticipants(rows);
}
async function getGalacticParticipation(accessToken) {
  const user = await getAuthenticatedUser(accessToken);
  const [rows, summary] = await Promise.all([
    rest("galactic_butterfly_participants?select=energy_code,consented_at,is_active,creator_display_name,show_public_name,created_at&user_id=eq." + encodeURIComponent(user.id) + "&limit=1"),
    getGalacticParticipationSummary()
  ]);
  return { participation: rows?.[0] || null, summary };
}
async function saveGalacticParticipation(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  if (input.consent !== true) {
    const error = new Error("Za prijavo moraš izrecno potrditi sodelovanje in javni prikaz svoje energije.");
    error.status = 400; throw error;
  }
  const profile = await getActiveProfileForApp(user.id, "earth-stars");
  if (!profile?.birth_date || profile.is_owner !== true || profile.profile_type !== "self") {
    const error = new Error("Za Galaktičnega metulja potrebuješ svoj osebni rojstni profil, ki si ga ustvaril/a v MY STAR ORIGIN. Deljen profil ali profil druge osebe ni primeren.");
    error.status = 400; throw error;
  }
  const energy = birthEnergyFromDate(profile.birth_date);
  const rows = await rest("galactic_butterfly_participants?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({ user_id: user.id, energy_code: energy, consented_at: new Date().toISOString(), is_active: true })
  });
  const summary = await getGalacticParticipationSummary();
  return { ok: true, participation: rows?.[0] || { energy_code: energy, is_active: true }, summary };
}
async function updateGalacticCreatorSpace(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  const displayName = String(input.creator_display_name || "").trim();
  const showPublicName = input.show_public_name === true;
  if (displayName.length > 40) {
    const error = new Error("Javno ime je lahko dolgo največ 40 znakov.");
    error.status = 400; throw error;
  }
  if (showPublicName && !displayName) {
    const error = new Error("Za javni prikaz izberi ime, ki ga želiš pokazati skupnosti.");
    error.status = 400; throw error;
  }
  const rows = await rest(
    "galactic_butterfly_participants?user_id=eq." + encodeURIComponent(user.id) + "&is_active=eq.true",
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        creator_display_name: displayName || null,
        show_public_name: showPublicName,
        updated_at: new Date().toISOString()
      })
    }
  );
  if (!rows?.[0]) {
    const error = new Error("Najprej vstopi v Galaktičnega metulja. Tvoj Creator Space še ni aktiven.");
    error.status = 404; throw error;
  }
  return { ok: true, participation: rows[0], summary: await getGalacticParticipationSummary() };
}
async function revokeGalacticParticipation(accessToken) {
  const user = await getAuthenticatedUser(accessToken);
  await rest("galactic_butterfly_participants?user_id=eq." + encodeURIComponent(user.id), { method: "DELETE", headers: { Prefer: "return=minimal" } });
  return { ok: true, participation: null, summary: await getGalacticParticipationSummary() };
}

function validActivityDate(value) {
  const date = String(value || "");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) {
    const error = new Error("Izberi veljaven datum aktivnosti.");
    error.status = 400; throw error;
  }
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    const error = new Error("Datum aktivnosti ni veljaven.");
    error.status = 400; throw error;
  }
  return date;
}
async function recordGalacticDailyActivity(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  const date = validActivityDate(input.activity_date);
  const activity = String(input.activity || "");
  if (!["journal", "tzolkin", "horoscope"].includes(activity)) {
    const error = new Error("Neznana vrsta dnevne aktivnosti.");
    error.status = 400; throw error;
  }
  const result = await rest("rpc/record_galactic_butterfly_daily_activity", {
    method: "POST",
    body: JSON.stringify({ p_user_id: user.id, p_activity_date: date, p_activity: activity })
  });
  return result || { ok: true, activity_date: date };
}
async function getGalacticDailyActivity(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  const start = validActivityDate(input.start_date);
  const end = validActivityDate(input.end_date);
  if (end < start || Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000) > 259) {
    const error = new Error("Obdobje aktivnosti mora obsegati največ 260 dni.");
    error.status = 400; throw error;
  }
  const query = new URLSearchParams({
    select: "activity_date,journal_completed,tzolkin_read,horoscope_read",
    user_id: "eq." + user.id,
    activity_date: "gte." + start,
    order: "activity_date.asc"
  });
  query.append("activity_date", "lte." + end);
  const rows = await rest("galactic_butterfly_daily_activity?" + query);
  return { activities: rows || [] };
}

module.exports = { recordGalacticDailyActivity, getGalacticDailyActivity, birthEnergyFromDate, summarizeGalacticParticipants, getGalacticParticipation, getGalacticParticipationSummary, saveGalacticParticipation, updateGalacticCreatorSpace, revokeGalacticParticipation };
