const { recordGalacticDailyActivity, getGalacticDailyActivity } = require("../../lib/galactic-butterfly");

module.exports = async function handler(req, res) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (!token) return res.status(401).json({ error: "Za beleženje dnevne aktivnosti se prijavi v BLINKITA račun." });
    if (req.method === "GET") {
      return res.status(200).json(await getGalacticDailyActivity(token, {
        start_date: req.query?.start_date,
        end_date: req.query?.end_date
      }));
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      return res.status(200).json(await recordGalacticDailyActivity(token, body));
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Galactic Butterfly daily activity failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Dnevne aktivnosti trenutno ni mogoče shraniti." });
  }
};
