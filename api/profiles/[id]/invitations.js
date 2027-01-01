const { authenticateRequest, handleCors, httpError } = require("../../../lib/multiverse-profiles");
const { createInvitation, listInvitations, revokeInvitation } = require("../../../lib/profile-invitations");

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
      return res.status(200).json({ invitations: await listInvitations(user.id, profileId) });
    }
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (req.method === "POST") {
      const invitation = await createInvitation(user.id, profileId, body);
      return res.status(201).json({ invitation });
    }
    if (req.method === "DELETE") {
      const id = String(body.invitation_id || req.query?.invitation_id || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
        throw httpError(400, "ID povabila ni veljaven.");
      return res.status(200).json(await revokeInvitation(user.id, profileId, id));
    }
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("BLINKITA profile invitations API failed:", error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Povabil trenutno ni mogoče upravljati."
    });
  }
};
