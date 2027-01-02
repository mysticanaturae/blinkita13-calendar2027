const { authenticateRequest, handleCors, assertAppKey, httpError, listAccessibleProfiles, listArchivedOwnedProfiles, createOwnedProfile } = require("../multiverse-profiles");
module.exports = async function handler(req, res) {
  if (handleCors(req, res, "GET, POST")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  try {
    const { user } = await authenticateRequest(req);
    if (req.method === "GET") {
      const appKey = assertAppKey(req.query?.app_key || "my-blinkita");
      const includeArchived = String(req.query?.include_archived || "").toLowerCase() === "true";
      if (includeArchived && appKey !== "my-star-origin") throw httpError(403, "Arhiv je na voljo samo v MY STAR ORIGIN.");
      const profiles = includeArchived ? await listArchivedOwnedProfiles(user.id) : await listAccessibleProfiles(user.id, appKey);
      return res.status(200).json({ profiles });
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      if (assertAppKey(body.app_key || "") !== "my-star-origin") throw httpError(403, "Ustvarjanje rojstnih profilov je mogoče samo v MY STAR ORIGIN.");
      const profile = await createOwnedProfile(user.id, body);
      return res.status(201).json({ profile });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("BLINKITA profiles API failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Profilov trenutno ni mogoče naložiti." });
  }
};
