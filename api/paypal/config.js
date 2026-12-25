module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const environment = String(process.env.PAYPAL_ENVIRONMENT || "").toLowerCase();
  const clientId = process.env.PAYPAL_CLIENT_ID;
  if (!["sandbox", "live"].includes(environment) || !clientId) {
    console.error("PayPal public configuration is missing or invalid.");
    return res.status(503).json({ error: "PayPal configuration is unavailable." });
  }
  return res.status(200).json({
    environment,
    clientId
  });
};
