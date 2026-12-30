module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const environment = String(process.env.PAYPAL_ENVIRONMENT || "").toLowerCase();
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const production = process.env.VERCEL_ENV === "production";
  if (!["sandbox", "live"].includes(environment) || !clientId || (production && environment !== "live")) {
    console.error("PayPal public configuration is missing or invalid.");
    return res.status(503).json({ error: "PayPal configuration is unavailable." });
  }
  const planIds = environment === "live"
    ? { monthly: "P-09B71540WT151271VNMWAOCA", yearly: "P-19222262X2243424XNMWAO6Y" }
    : { monthly: "P-7SP07439DW046843BNMXOH7Y", yearly: "P-5EG4918705918200GNMXOIOA" };
  return res.status(200).json({ environment, clientId, planIds });
};
