const { getAuthenticatedUser } = require("./supabase");

function config() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase server environment is not configured");
  return { url: url.replace(/\\/$/, ""), serviceKey };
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
    if (response.status === 409 || body?.code === "23505") {
      error.status = 409;
      error.message = "Ta energija je že zastopana ali pa ima tvoj račun že prijavljeno drugo energijo.";
    }
    throw error;
  }
  return body;
}
function canonicalEnergy(value) {
  const text = String(value || "").trim();
  const names = ["Imix","Ik’","Akbal","Kan","Chicchan","Cimi","Manik’","Lamat","Muluc","Oc","Chuen","Eb","Ben","Ix","Men","Cib","Caban","Etznab","Cauac","Ahau"];
  const match = text.match(/^(1[0-3]|[1-9])\\s+(.+)$/u);
  if (!match || !names.includes(match[2])) return null;
  return match[1] + " " + match[2];
}
async function getGalacticParticipation(accessToken) {
  const user = await getAuthenticatedUser(accessToken);
  const rows = await rest("galactic_butterfly_participants?select=energy_code,consented_at,is_active&user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
  return { participation: rows?.[0] || null };
}
async function saveGalacticParticipation(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  if (input.consent !== true) {
    const error = new Error("Za prijavo moraš izrecno potrditi sodelovanje in javni prikaz svoje energije.");
    error.status = 400; throw error;
  }
  const energy = canonicalEnergy(input.energy_code);
  if (!energy) {
    const error = new Error("Izbrana Tzolk’in kombinacija ni veljavna.");
    error.status = 400; throw error;
  }
  const rows = await rest("galactic_butterfly_participants?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({ user_id: user.id, energy_code: energy, consented_at: new Date().toISOString(), is_active: true })
  });
  return { ok: true, participation: rows?.[0] || { energy_code: energy, is_active: true } };
}
async function revokeGalacticParticipation(accessToken) {
  const user = await getAuthenticatedUser(accessToken);
  await rest("galactic_butterfly_participants?user_id=eq." + encodeURIComponent(user.id), { method: "DELETE", headers: { Prefer: "return=minimal" } });
  return { ok: true, participation: null };
}
module.exports = { getGalacticParticipation, saveGalacticParticipation, revokeGalacticParticipation };
