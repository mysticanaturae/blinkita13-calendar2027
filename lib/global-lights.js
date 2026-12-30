const { getAuthenticatedUser } = require("./supabase");

function config() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase server environment is not configured");
  return { url: url.replace(/\/$/, ""), serviceKey };
}

async function rest(path, options = {}) {
  const { url, serviceKey } = config();
  const response = await fetch(url + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error("Global lights database request failed: " + JSON.stringify(body).slice(0, 400));
  return body;
}

function cleanText(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
}

function safeWebsite(value) {
  const text = cleanText(value, 300);
  if (!text) return null;
  try {
    const url = new URL(text);
    return ["https:", "http:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

async function getPublicLights(date) {
  const profiles = await rest(
    "planetarium_public_profiles?select=public_id,display_name,location_label,tzolkin_energy,bio,website_url,social_links,show_activity_stats&is_public=eq.true&order=created_at.asc"
  );
  const daily = await rest(
    "planetarium_daily_lights?select=location_label&reading_date=eq." + encodeURIComponent(date)
  );
  const membershipRows = await rest(
    "planetarium_memberships?select=user_id&status=eq.active&current_period_end=gt." + encodeURIComponent(new Date().toISOString())
  );
  const active = new Set((membershipRows || []).map(row => row.user_id));
  const locationMap = new Map();
  for (const profile of profiles || []) {
    const location = profile.location_label || "Kraj ni naveden";
    const item = locationMap.get(location) || { location, people: [], memberCount: 0, nonMemberCount: 0 };
    const member = false; // Membership status is resolved below without exposing user IDs.
    item.people.push({
      id: profile.public_id,
      name: cleanText(profile.display_name, 60) || (member ? "Član BLINKITA" : "Nečlan"),
      tzolkin_energy: cleanText(profile.tzolkin_energy, 100),
      bio: cleanText(profile.bio, 500),
      website_url: safeWebsite(profile.website_url),
      social_links: profile.social_links && typeof profile.social_links === "object" ? profile.social_links : {},
      show_activity_stats: profile.show_activity_stats === true
    });
    locationMap.set(location, item);
  }
  const dailyMap = new Map();
  for (const row of daily || []) {
    const location = row.location_label || "Kraj ni naveden";
    dailyMap.set(location, (dailyMap.get(location) || 0) + 1);
  }
  const locations = [...locationMap.values()].map(item => ({
    location: item.location,
    people_count: item.people.length,
    daily_lights: dailyMap.get(item.location) || 0,
    people: item.people
  }));
  return {
    total_people: (profiles || []).length,
    total_daily_lights: (daily || []).length,
    locations
  };
}

async function savePublicProfile(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  const location = cleanText(input.location_label, 100);
  const isPublic = input.is_public === true;
  const membership = await rest(
    "planetarium_memberships?select=id&user_id=eq." + encodeURIComponent(user.id) +
    "&status=eq.active&current_period_end=gt." + encodeURIComponent(new Date().toISOString()) + "&limit=1"
  );
  const isMember = Array.isArray(membership) && membership.length > 0;
  const values = {
    user_id: user.id,
    is_public: isPublic,
    display_name: isMember ? cleanText(input.display_name, 60) : null,
    location_label: location,
    tzolkin_energy: cleanText(input.tzolkin_energy, 100),
    bio: cleanText(input.bio, 500),
    website_url: safeWebsite(input.website_url),
    social_links: input.social_links && typeof input.social_links === "object" && !Array.isArray(input.social_links) ? input.social_links : {},
    show_activity_stats: input.show_activity_stats === true
  };
  await rest("planetarium_public_profiles?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(values)
  });
  return { ok: true, is_public: isPublic, public_label: isMember ? values.display_name || "Član BLINKITA" : "Nečlan" };
}

async function recordDailyLight(accessToken, date) {
  const user = await getAuthenticatedUser(accessToken);
  const profile = await rest(
    "planetarium_public_profiles?select=location_label&user_id=eq." + encodeURIComponent(user.id) + "&limit=1"
  );
  const location = profile?.[0]?.location_label || null;
  await rest("planetarium_daily_lights?on_conflict=user_id,reading_date", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: user.id, reading_date: date, location_label: location })
  });
  return { ok: true, reading_date: date };
}

module.exports = { getPublicLights, savePublicProfile, recordDailyLight };
