const { recordDailyLight } = require("../../lib/global-lights");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  try {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const date = String(body.reading_date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "A valid reading date is required." });
    const visitorToken = String(body.visitor_token || "");
    return res.status(200).json(await recordDailyLight(token || null, date, visitorToken, body.location_label));
  } catch (error) {
    console.error("Daily light request failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Daily light could not be recorded." });
  }
};
