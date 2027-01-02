const { getGalacticParticipation, getGalacticParticipationSummary, saveGalacticParticipation, updateGalacticCreatorSpace, revokeGalacticParticipation } = require("../../lib/galactic-butterfly");

module.exports = async function handler(req, res) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") {
      if (!token) return res.status(200).json({ summary: await getGalacticParticipationSummary() });
      return res.status(200).json(await getGalacticParticipation(token));
    }
    if (req.method === "POST") {
      if (!token) return res.status(401).json({ error: "Za prijavo v Galaktičnega metulja se prijavi v BLINKITA račun." });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      return res.status(200).json(await saveGalacticParticipation(token, body));
    }
    if (req.method === "PATCH") {
      if (!token) return res.status(401).json({ error: "Za urejanje Creator Space se prijavi v BLINKITA račun." });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      return res.status(200).json(await updateGalacticCreatorSpace(token, body));
    }
    if (req.method === "DELETE") {
      if (!token) return res.status(401).json({ error: "Za preklic sodelovanja se prijavi v BLINKITA račun." });
      return res.status(200).json(await revokeGalacticParticipation(token));
    }
    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Galactic butterfly participation failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Prijava trenutno ni na voljo." });
  }
};
