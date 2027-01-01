const { handleCors, httpError } = require("../../lib/multiverse-profiles");
const { previewInvitation } = require("../../lib/profile-invitations");

module.exports = async function handler(req, res) {
  if (handleCors(req, res, "GET")) return;
  res.setHeader("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  try {
    const preview = await previewInvitation(req.query?.token);
    return res.status(200).json({ invitation: preview });
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Povabila trenutno ni mogoče preveriti."
    });
  }
};
