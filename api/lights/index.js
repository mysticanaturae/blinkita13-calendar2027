const { getPublicLights, getOwnPublicProfile, savePublicProfile } = require("../../lib/global-lights");

module.exports = async function handler(req, res) {
  const authToken = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  res.setHeader("Cache-Control", authToken ? "private, no-store" : "public, s-maxage=30, stale-while-revalidate=60");
  try {
    if (req.method === "GET") {
      const date = String(req.query?.date || new Date().toISOString().slice(0, 10));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Invalid date." });
      const result = await getPublicLights(date);
      if (authToken) result.my_profile = await getOwnPublicProfile(authToken);
      return res.status(200).json(result);
    }
    if (req.method === "POST") {
      const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!token) return res.status(401).json({ error: "Sign in is required." });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      return res.status(200).json(await savePublicProfile(token, body));
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Global lights request failed:", error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Global lights are temporarily unavailable." });
  }
};
