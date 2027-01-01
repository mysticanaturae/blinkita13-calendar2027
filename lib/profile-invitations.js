const crypto = require("crypto");
const { db, httpError, assertAppKey } = require("./multiverse-profiles");

function normalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw httpError(400, "Vnesi veljaven e-poštni naslov.");
  return email;
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
async function sendInvitationEmail(email, token, permission, appKey, expiresAt) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BLINKITA_INVITE_FROM;
  const appUrl = String(process.env.BLINKITA_APP_URL || "https://koledar2027.blinkita.si").replace(/\/$/, "");
  if (!apiKey || !from) throw new Error("Invitation email is not configured.");
  const link = appUrl + "/accept-invitation.html?token=" + encodeURIComponent(token);
  const appLabel = appKey === "*" ? "vseh aplikacijah BLINKITA" : "aplikaciji BLINKITA " + appKey;
  const permissionLabel = { view: "ogled", use: "uporabo", edit: "urejanje" }[permission];
  const expiry = new Date(expiresAt).toLocaleString("sl-SI", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Povabilo za dostop do profila v BLINKITA",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;line-height:1.6">
        <h2>BLINKITA · Povabilo</h2>
        <p>Prejeli ste povabilo za ${permissionLabel} profila v ${appLabel}.</p>
        <p>Dostop se aktivira šele, ko povabilo sprejmete s tem e-poštnim naslovom in ste prijavljeni v BLINKITA račun.</p>
        <p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#173f35;color:#fff;text-decoration:none;border-radius:6px">Preglej povabilo</a></p>
        <p>Povezava velja do: ${expiry}.</p>
        <p>Če povabila ne pričakujete, lahko to sporočilo prezrete.</p>
      </div>`,
      text: "Prejeli ste povabilo za " + permissionLabel + " profila v " + appLabel + ". Prijavite se ali ustvarite BLINKITA račun z naslovom " + email + " in sprejmite povabilo: " + link + ". Povabilo velja do " + expiry + "."
    })
  });
  if (!response.ok) throw new Error("Invitation email could not be sent.");
  return response.json().catch(() => ({}));
}
async function createInvitation(ownerUserId, profileId, input) {
  const q = new URLSearchParams({ select: "id,profile_name,archived_at", id: "eq." + profileId, user_id: "eq." + ownerUserId, limit: "1" });
  const profile = (await db("natal_profiles?" + q))?.[0];
  if (!profile) throw httpError(404, "Profila ne najdem ali nisi njegov lastnik.");
  if (profile.archived_at) throw httpError(409, "Za arhiviran profil povabila ni mogoče poslati.");
  const email = normalizeEmail(input.email);
  const permission = String(input.permission_level || "").trim();
  if (!["view", "use", "edit"].includes(permission)) throw httpError(400, "Izberi dovoljenje view, use ali edit.");
  const appKey = input.app_key === "*" ? "*" : assertAppKey(input.app_key);
  const days = input.expires_in_days == null ? 7 : Number(input.expires_in_days);
  if (!Number.isInteger(days) || days < 1 || days > 30) throw httpError(400, "Povabilo lahko velja od 1 do 30 dni.");
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  const token = crypto.randomBytes(32).toString("base64url");
  const values = {
    profile_id: profileId, owner_user_id: ownerUserId, invited_email: email,
    app_key: appKey, permission_level: permission, token_hash: hashToken(token), expires_at: expiresAt
  };
  const rows = await db("profile_invitations", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(values)
  });
  const invitation = rows?.[0];
  if (!invitation?.id) throw new Error("Invitation could not be created.");
  try {
    await sendInvitationEmail(email, token, permission, appKey, expiresAt);
  } catch (error) {
    await db("profile_invitations?id=eq." + invitation.id, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ revoked_at: new Date().toISOString() })
    }).catch(() => null);
    throw httpError(503, "Povabila trenutno ni mogoče poslati. Preveri e-poštno nastavitev in poskusi znova.");
  }
  return { id: invitation.id, invited_email: email, app_key: appKey, permission_level: permission, expires_at: expiresAt };
}
async function listInvitations(ownerUserId, profileId) {
  const q = new URLSearchParams({
    select: "id,invited_email,app_key,permission_level,expires_at,accepted_at,accepted_by_user_id,revoked_at,created_at",
    profile_id: "eq." + profileId, owner_user_id: "eq." + ownerUserId, order: "created_at.desc"
  });
  return await db("profile_invitations?" + q) || [];
}
async function revokeInvitation(ownerUserId, profileId, invitationId) {
  const q = new URLSearchParams({
    select: "id,profile_id,invited_email,revoked_at,accepted_at",
    id: "eq." + invitationId, profile_id: "eq." + profileId, owner_user_id: "eq." + ownerUserId, limit: "1"
  });
  const row = (await db("profile_invitations?" + q))?.[0];
  if (!row) throw httpError(404, "Povabila ne najdem.");
  if (row.accepted_at) throw httpError(409, "Povabilo je že sprejeto. Če želiš preklicati dostop, prekliči pripadajoče dovoljenje.");
  if (!row.revoked_at) {
    await db("profile_invitations?id=eq." + invitationId, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ revoked_at: new Date().toISOString() })
    });
    await db("profile_permission_audit", {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ profile_id: profileId, actor_user_id: ownerUserId, target_user_id: null,
        app_key: null, action: "invitation_revoked", new_values: { invitation_id: invitationId, invited_email: row.invited_email } })
    });
  }
  return { revoked: true, invitation_id: invitationId };
}
async function previewInvitation(token) {
  const raw = String(token || "").trim();
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(raw)) throw httpError(400, "Povezava do povabila ni veljavna.");
  const q = new URLSearchParams({
    select: "id,invited_email,app_key,permission_level,expires_at,accepted_at,revoked_at,profile_id",
    token_hash: "eq." + hashToken(raw), limit: "1"
  });
  const invitation = (await db("profile_invitations?" + q))?.[0];
  if (!invitation) throw httpError(404, "Povabilo ni veljavno ali je bilo odstranjeno.");
  if (invitation.revoked_at) throw httpError(410, "To povabilo je bilo preklicano.");
  if (invitation.accepted_at) throw httpError(409, "To povabilo je bilo že sprejeto.");
  if (Date.parse(invitation.expires_at) <= Date.now()) throw httpError(410, "To povabilo je poteklo.");
  const profileQ = new URLSearchParams({
    select: "profile_name,archived_at", id: "eq." + invitation.profile_id, limit: "1"
  });
  const profile = (await db("natal_profiles?" + profileQ))?.[0];
  if (!profile || profile.archived_at) throw httpError(409, "Profil ni več na voljo.");
  return {
    profile_name: profile.profile_name,
    invited_email: invitation.invited_email,
    app_key: invitation.app_key,
    permission_level: invitation.permission_level,
    expires_at: invitation.expires_at
  };
}
async function acceptInvitation(userId, token) {
  const raw = String(token || "").trim();
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(raw)) throw httpError(400, "Povezava do povabila ni veljavna.");
  try {
    const result = await db("rpc/accept_profile_invitation", {
      method: "POST", body: JSON.stringify({ p_token_hash: hashToken(raw), p_accepting_user_id: userId })
    });
    return result;
  } catch (error) {
    const message = String(error.message || "");
    if (message.includes("INVITATION_NOT_FOUND")) throw httpError(404, "Povabilo ni veljavno ali je bilo že odstranjeno.");
    if (message.includes("INVITATION_REVOKED")) throw httpError(410, "To povabilo je bilo preklicano.");
    if (message.includes("INVITATION_ALREADY_ACCEPTED")) throw httpError(409, "To povabilo je bilo že sprejeto.");
    if (message.includes("INVITATION_EXPIRED")) throw httpError(410, "To povabilo je poteklo.");
    if (message.includes("INVITATION_EMAIL_MISMATCH")) throw httpError(403, "Prijavi se z e-poštnim naslovom, na katerega je bilo poslano povabilo, in potrdi naslov.");
    if (message.includes("OWNER_CANNOT_ACCEPT_OWN_INVITATION")) throw httpError(400, "Lastnik ne more sprejeti lastnega povabila.");
    if (message.includes("PROFILE_ARCHIVED")) throw httpError(409, "Profil je arhiviran, zato povabila ni mogoče sprejeti.");
    throw error;
  }
}
module.exports = { createInvitation, listInvitations, revokeInvitation, previewInvitation, acceptInvitation };
