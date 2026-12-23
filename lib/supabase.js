function config() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !serviceKey || !publishableKey) throw new Error("Supabase server environment is not configured");
  return { url: url.replace(/\/$/, ""), serviceKey, publishableKey };
}
async function getAuthenticatedUser(accessToken) {
  const { url, publishableKey } = config();
  const response = await fetch(url + "/auth/v1/user", {
    headers: { apikey: publishableKey, Authorization: "Bearer " + accessToken }
  });
  const user = await response.json().catch(() => ({}));
  if (!response.ok || !user.id) {
    const error = new Error("Please sign in again before continuing.");
    error.status = 401;
    throw error;
  }
  return user;
}
async function upsertMembership(values) {
  const { url, serviceKey } = config();
  const response = await fetch(url + "/rest/v1/planetarium_memberships?on_conflict=paypal_subscription_id", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(values)
  });
  if (!response.ok) throw new Error("Could not save Planetarium membership: " + (await response.text()).slice(0, 500));
}
async function getMembershipBySubscription(subscriptionId) {
  const { url, serviceKey } = config();
  const query = new URLSearchParams({
    select: "user_id,current_period_end,status",
    paypal_subscription_id: "eq." + subscriptionId,
    limit: "1"
  });
  const response = await fetch(url + "/rest/v1/planetarium_memberships?" + query, {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
  });
  if (!response.ok) throw new Error("Could not read existing membership");
  const rows = await response.json();
  return rows[0] || null;
}
async function recordWebhookEvent(event) {
  const { url, serviceKey } = config();
  const response = await fetch(url + "/rest/v1/planetarium_payment_events", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: "resolution=ignore-duplicates,return=minimal"
    },
    body: JSON.stringify({
      event_id: event.id,
      event_type: event.event_type,
      subscription_id: event.subscription_id || null
    })
  });
  if (!response.ok) throw new Error("Could not record PayPal webhook event");
}
module.exports = { getAuthenticatedUser, upsertMembership, getMembershipBySubscription, recordWebhookEvent };
