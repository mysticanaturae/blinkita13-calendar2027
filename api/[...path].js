const handlers = {
  profileInvitationsAccept: require("../lib/api-handlers/profile-invitations-accept"),
  profileInvitationsPreview: require("../lib/api-handlers/profile-invitations-preview"),
  profileActive: require("../lib/api-handlers/profile-active"),
  profileIndex: require("../lib/api-handlers/profile-index"),
  profilesIndex: require("../lib/api-handlers/profiles-index"),
  profilesDetail: require("../lib/api-handlers/profiles-detail"),
  profilesInvitations: require("../lib/api-handlers/profiles-invitations"),
  profilesPermissions: require("../lib/api-handlers/profiles-permissions"),
  profilesRestore: require("../lib/api-handlers/profiles-restore")
};

function resolveRoute(pathValue) {
  let parts = Array.isArray(pathValue) ? pathValue : String(pathValue || "").split("/").filter(Boolean);
  try { parts = parts.map(part => decodeURIComponent(String(part))); } catch { return null; }

  if (parts.length === 2 && parts[0] === "profile-invitations" && parts[1] === "accept") return { handler: "profileInvitationsAccept" };
  if (parts.length === 2 && parts[0] === "profile-invitations" && parts[1] === "preview") return { handler: "profileInvitationsPreview" };
  if (parts.length === 2 && parts[0] === "profile" && parts[1] === "active") return { handler: "profileActive" };
  if (parts.length === 1 && parts[0] === "profile") return { handler: "profileIndex" };
  if (parts.length === 1 && parts[0] === "profiles") return { handler: "profilesIndex" };
  if (parts.length === 2 && parts[0] === "profiles" && parts[1]) return { handler: "profilesDetail", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "invitations") return { handler: "profilesInvitations", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "permissions") return { handler: "profilesPermissions", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "restore") return { handler: "profilesRestore", id: parts[1] };
  return null;
}

module.exports = async function handler(req, res) {
  const pathValue = req.query?.path ?? new URL(req.url || "/", "https://blinkita.invalid").pathname.replace(/^\/api\/?/, "");
  const route = resolveRoute(pathValue);
  if (!route) return res.status(404).json({ error: "API route not found." });
  req.query = { ...(req.query || {}), ...(route.id ? { id: route.id } : {}) };
  return handlers[route.handler](req, res);
};

module.exports.resolveRoute = resolveRoute;
module.exports.routeHandlers = handlers;
