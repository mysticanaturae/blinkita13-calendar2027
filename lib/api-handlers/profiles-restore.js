const { authenticateRequest, handleCors, assertAppKey, httpError, restoreBirthProfileFromStarOrigin } = require("../multiverse-profiles");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "POST")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  try {
    const { user } = await authenticateRequest(req);
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }
    const appKey = assertAppKey(req.query?.id ? req.query?.app_key || "my-star-origin" : "");
    if (appKey !== "my-star-origin") throw httpError(403, "Obnovitev profila je mogoča samo v MY STAR ORIGIN.");
    const id = String(req.query?.id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw httpError(400, "ID profila ni veljaven.");
    const profile = await restoreBirthProfileFromStarOrigin(user.id, id);
    return res.status(200).json({ ok: true, profile });
  } catch (error) {
    console.error("BLINKITA profile restore API failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Profila trenutno ni mogoče obnoviti." });
  }
};
