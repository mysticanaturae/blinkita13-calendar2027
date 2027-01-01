function resolveRoute(pathValue) {
  let parts = Array.isArray(pathValue) ? pathValue : String(pathValue || "").split("/").filter(Boolean);
  try { parts = parts.map(part => decodeURIComponent(String(part))); } catch { return null; }

  if (parts.length === 2 && parts[0] === "profile-invitations" && parts[1] === "accept") return { handler: "../lib/api-handlers/profile-invitations-accept" };
  if (parts.length === 2 && parts[0] === "profile-invitations" && parts[1] === "preview") return { handler: "../lib/api-handlers/profile-invitations-preview" };
  if (parts.length === 2 && parts[0] === "profile" && parts[1] === "active") return { handler: "../lib/api-handlers/profile-active" };
  if (parts.length === 1 && parts[0] === "profile") return { handler: "../lib/api-handlers/profile-index" };
  if (parts.length === 1 && parts[0] === "profiles") return { handler: "../lib/api-handlers/profiles-index" };
  if (parts.length === 2 && parts[0] === "profiles" && parts[1]) return { handler: "../lib/api-handlers/profiles-detail", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "invitations") return { handler: "../lib/api-handlers/profiles-invitations", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "permissions") return { handler: "../lib/api-handlers/profiles-permissions", id: parts[1] };
  if (parts.length === 3 && parts[0] === "profiles" && parts[1] && parts[2] === "restore") return { handler: "../lib/api-handlers/profiles-restore", id: parts[1] };
  return null;
}

module.exports = async function handler(req, res) {
  const pathValue = req.query?.path ?? new URL(req.url || "/", "https://blinkita.invalid").pathname.replace(/^\/api\/?/, "");
  const route = resolveRoute(pathValue);
  if (!route) return res.status(404).json({ error: "API route not found." });
  req.query = { ...(req.query || {}), ...(route.id ? { id: route.id } : {}) };
  return require(route.handler)(req, res);
};

module.exports.resolveRoute = resolveRoute;
