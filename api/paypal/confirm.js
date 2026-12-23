const { getSubscription, planForId, membershipValues } = require("../../lib/paypal");
const { getAuthenticatedUser, upsertMembership } = require("../../lib/supabase");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const authorization = req.headers.authorization || "";
    const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!accessToken) return res.status(401).json({ error: "Sign in is required." });
    const user = await getAuthenticatedUser(accessToken);
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const subscriptionId = String(body.subscriptionID || "").trim();
    const requestedPlan = body.planCode;
    if (!subscriptionId || !["monthly", "yearly"].includes(requestedPlan)) {
      return res.status(400).json({ error: "A valid subscription and plan are required." });
    }
    const subscription = await getSubscription(subscriptionId);
    if (subscription.custom_id !== user.id) {
      return res.status(403).json({ error: "This PayPal subscription does not belong to the signed-in account." });
    }
    if (planForId(subscription.plan_id) !== requestedPlan) {
      return res.status(400).json({ error: "The PayPal plan does not match the selected membership." });
    }
    if (String(subscription.status).toUpperCase() !== "ACTIVE") {
      return res.status(409).json({ error: "PayPal has not activated this subscription yet. The webhook will update access when activation is confirmed." });
    }
    await upsertMembership(membershipValues(subscription, user.id));
    return res.status(200).json({ ok: true, status: "active" });
  } catch (error) {
    console.error("Planetarium PayPal confirmation failed:", error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Payment confirmation is temporarily unavailable."
    });
  }
};
