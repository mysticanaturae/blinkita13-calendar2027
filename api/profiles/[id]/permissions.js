const {
  authenticateRequest, handleCors, httpError,
  manageProfilePermission, revokeProfilePermission, listProfilePermissions
} = require("../../lib/multiverse-profiles");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "GET, POST, DELETE")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  try {
    const { user } = await authenticateRequest(req);
    const profileId = String(req.query?.id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(profileId))
      throw httpError(400, "ID profila ni veljaven.");

    if (req.method === "GET") {
      const permissions = await listProfilePermissions(user.id, profileId);
      return res.status(200).json({ permissions });
    }
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (req.method === "POST") {
      const permission = await manageProfilePermission(user.id, profileId, body);
      return res.status(201).json({ permission });
    }
    if (req.method === "DELETE") {
      const permissionId = String(body.permission_id || req.query?.permission_id || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(permissionId))
        throw httpError(400, "ID dovoljenja ni veljaven.");
      const result = await revokeProfilePermission(user.id, profileId, permissionId);
      return res.status(200).json(result);
    }
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("BLINKITA profile permissions API failed:", error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Dovoljenj trenutno ni mogoče upravljati."
    });
  }
};
