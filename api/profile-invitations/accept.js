const { authenticateRequest, handleCors, httpError } = require("../../lib/multiverse-profiles");
const { acceptInvitation } = require("../../lib/profile-invitations");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "POST")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }
    const { user } = await authenticateRequest(req);
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const result = await acceptInvitation(user.id, body.token);
    return res.status(200).json(result);
  } catch (error) {
    console.error("BLINKITA invitation acceptance failed:", error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Povabila trenutno ni mogoče sprejeti."
    });
  }
};
