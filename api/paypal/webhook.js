const { required, paypalRequest, getSubscription, planForId, membershipValues } = require("../../lib/paypal");
const { upsertMembership, getMembershipBySubscription, recordWebhookEvent } = require("../../lib/supabase");
const HANDLED_EVENTS = new Set([
  "BILLING.SUBSCRIPTION.ACTIVATED",
  "BILLING.SUBSCRIPTION.UPDATED",
  "BILLING.SUBSCRIPTION.CANCELLED",
  "BILLING.SUBSCRIPTION.SUSPENDED",
  "BILLING.SUBSCRIPTION.EXPIRED",
  "BILLING.SUBSCRIPTION.PAYMENT.FAILED",
  "PAYMENT.SALE.COMPLETED",
  "PAYMENT.SALE.DENIED"
]);
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).send("Method not allowed");
  }
  try {
    const event = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (!event.id || !event.event_type) return res.status(400).json({ error: "Invalid webhook payload" });
    const verification = await paypalRequest("/v1/notifications/verify-webhook-signature", {
      method: "POST",
      body: JSON.stringify({
        auth_algo: req.headers["paypal-auth-algo"],
        cert_url: req.headers["paypal-cert-url"],
        transmission_id: req.headers["paypal-transmission-id"],
        transmission_sig: req.headers["paypal-transmission-sig"],
        transmission_time: req.headers["paypal-transmission-time"],
        webhook_id: required("PAYPAL_WEBHOOK_ID"),
        webhook_event: event
      })
    });
    if (verification.verification_status !== "SUCCESS") {
      return res.status(400).json({ error: "PayPal webhook signature verification failed" });
    }
    if (!HANDLED_EVENTS.has(event.event_type)) return res.status(200).json({ received: true, ignored: true });
    const resource = event.resource || {};
    const subscriptionId = resource.billing_agreement_id || resource.id;
    if (!subscriptionId) return res.status(200).json({ received: true, ignored: true });
    const subscription = await getSubscription(subscriptionId);
    const planCode = planForId(subscription.plan_id);
    const userId = subscription.custom_id;
    if (!planCode || !userId) {
      console.error("Ignoring PayPal subscription without a known plan or custom_id", subscriptionId);
      return res.status(200).json({ received: true, ignored: true });
    }
    const existing = await getMembershipBySubscription(subscriptionId);
    const values = membershipValues(subscription, userId);
    if (!values.current_period_end && existing?.current_period_end) {
      values.current_period_end = existing.current_period_end;
    }
    if (String(subscription.status).toUpperCase() === "CANCELLED") {
      values.cancel_at_period_end = Boolean(
        values.current_period_end && new Date(values.current_period_end).getTime() > Date.now()
      );
      values.status = values.cancel_at_period_end ? "active" : "cancelled";
    }
    await upsertMembership(values);
    await recordWebhookEvent({ id: event.id, event_type: event.event_type, subscription_id: subscriptionId });
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Planetarium PayPal webhook failed:", error);
    return res.status(500).json({ error: "Webhook processing failed; PayPal may retry the event." });
  }
};
