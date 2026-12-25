const PLAN_IDS = {
  monthly: "P-7SP07439DW046843BNMXOH7Y",
  yearly: "P-5EG4918705918200GNMXOIOA"
};
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error("Missing server environment variable: " + name);
  return value;
}
function paypalBase() {
  const environment = required("PAYPAL_ENVIRONMENT").toLowerCase();
  if (environment === "sandbox") return "https://api-m.sandbox.paypal.com";
  if (environment === "live") return "https://api-m.paypal.com";
  throw new Error("PAYPAL_ENVIRONMENT must be sandbox or live");
}
async function paypalAccessToken() {
  const clientId = required("PAYPAL_CLIENT_ID");
  const secret = required("PAYPAL_CLIENT_SECRET");
  const response = await fetch(paypalBase() + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(clientId + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("PayPal authentication failed");
  return data.access_token;
}
async function paypalRequest(path, options = {}) {
  const token = await paypalAccessToken();
  const response = await fetch(paypalBase() + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "PayPal API request failed");
    error.status = response.status;
    throw error;
  }
  return data;
}
async function getSubscription(subscriptionId) {
  return paypalRequest("/v1/billing/subscriptions/" + encodeURIComponent(subscriptionId));
}
function planForId(planId) {
  return Object.entries(PLAN_IDS).find(([, id]) => id === planId)?.[0] || null;
}
function membershipValues(subscription, userId) {
  const planCode = planForId(subscription.plan_id);
  if (!planCode) throw new Error("Subscription uses an unrecognized Planetarium plan");
  const startTime = subscription.start_time || subscription.create_time || new Date().toISOString();
  let nextBilling = subscription.billing_info?.next_billing_time || null;
  if (!nextBilling) {
    const fallbackEnd = new Date(startTime);
    if (planCode === "monthly") fallbackEnd.setUTCMonth(fallbackEnd.getUTCMonth() + 1);
    else fallbackEnd.setUTCFullYear(fallbackEnd.getUTCFullYear() + 1);
    nextBilling = fallbackEnd.toISOString();
  }
  const paypalStatus = String(subscription.status || "").toUpperCase();
  let status = "pending";
  let cancelAtPeriodEnd = false;
  if (paypalStatus === "ACTIVE") status = "active";
  else if (paypalStatus === "SUSPENDED") status = "suspended";
  else if (paypalStatus === "CANCELLED") {
    if (nextBilling && new Date(nextBilling).getTime() > Date.now()) {
      status = "active";
      cancelAtPeriodEnd = true;
    } else status = "cancelled";
  } else if (paypalStatus === "EXPIRED") status = "expired";
  return {
    user_id: userId,
    plan_code: planCode,
    amount: planCode === "monthly" ? 13 : 130,
    currency: "EUR",
    provider: "paypal",
    status,
    paypal_subscription_id: subscription.id,
    paypal_plan_id: subscription.plan_id,
    payer_email: subscription.subscriber?.email_address || null,
    current_period_start: startTime,
    current_period_end: nextBilling,
    cancel_at_period_end: cancelAtPeriodEnd
  };
}
module.exports = { required, paypalRequest, getSubscription, planForId, membershipValues };
