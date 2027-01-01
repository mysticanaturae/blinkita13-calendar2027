const {
  authenticateRequest, handleCors, assertAppKey, getAccessibleProfile, httpError,
  updateBirthProfileFromStarOrigin, archiveBirthProfileFromStarOrigin
} = require("../multiverse-profiles");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "GET, PATCH, DELETE")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  try {
    const { user } = await authenticateRequest(req);
    const id = String(req.query?.id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw httpError(400, "ID profila ni veljaven.");
    if (req.method === "GET") {
      const appKey = assertAppKey(req.query?.app_key || "my-blinkita");
      const result = await getAccessibleProfile(user.id, id, appKey, "view");
      return res.status(200).json({ profile: result.profile, is_owner: result.is_owner, permission_level: result.permission_level });
    }
    if (req.method === "PATCH") {
      const appKey = assertAppKey(req.query?.app_key || "");
      if (appKey !== "my-star-origin") throw httpError(403, "Rojstne podatke je mogoče urejati samo v MY STAR ORIGIN.");
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      const profile = await updateBirthProfileFromStarOrigin(user.id, id, body);
      return res.status(200).json({ profile });
    }
    if (req.method === "DELETE") {
      const appKey = assertAppKey(req.query?.app_key || "");
      if (appKey !== "my-star-origin") throw httpError(403, "Arhiviranje profila je mogoče samo v MY STAR ORIGIN.");
      const profile = await archiveBirthProfileFromStarOrigin(user.id, id);
      return res.status(200).json({ ok: true, profile });
    }
    res.setHeader("Allow", "GET, PATCH, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("BLINKITA profile detail API failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Profila trenutno ni mogoče obdelati." });
  }
};
