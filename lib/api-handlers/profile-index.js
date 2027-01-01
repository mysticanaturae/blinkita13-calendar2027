const { getSharedProfile } = require("../shared-profile");
const { getAuthenticatedUser } = require("../supabase");
const { getActiveProfileForApp, assertAppKey } = require("../multiverse-profiles");
module.exports = async function handler(req, res) {
  const allowedOrigins = new Set(["https://koledar2027.blinkita.si", "https://www.blinkita.si", "https://blinkita.si", "https://multiverse.blinkita.com"]);
  const origin = String(req.headers.origin || "");
  if (allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Accept");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
  if (req.method === "OPTIONS") {
    if (!allowedOrigins.has(origin)) return res.status(403).end();
    return res.status(204).end();
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Za ogled osebnega profila se prijavi v BLINKITA račun." });
  try {
    res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    const appKey = req.query?.app_key ? assertAppKey(req.query.app_key) : null;
    if (appKey) {
      const user = await getAuthenticatedUser(token);
      const profile = await getActiveProfileForApp(user.id, appKey);
      return res.status(200).json({ profile, app_key: appKey });
    }
    const result = await getSharedProfile(token);
    return res.status(200).json({ profile: result.profile });
  } catch (error) {
    console.error("BLINKITA shared profile request failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Osebnega profila trenutno ni mogoče naložiti." });
  }
};
