const { authenticateRequest, handleCors, assertAppKey, setActiveProfile, httpError } = require("../../lib/multiverse-profiles");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "POST")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  try {
    const { user } = await authenticateRequest(req);
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const appKey = assertAppKey(body.app_key);
    const id = String(body.profile_id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw httpError(400, "ID profila ni veljaven.");
    }
    const active = await setActiveProfile(user.id, appKey, id);
    return res.status(200).json({ ok: true, active_profile: active });
  } catch (error) {
    console.error("BLINKITA active profile API failed:", error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Aktivnega profila trenutno ni mogoče shraniti."
    });
  }
};
