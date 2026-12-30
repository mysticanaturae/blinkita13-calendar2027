const crypto = require("crypto");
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

// Accept only a city/region and optional country, never a street address or coordinates.
function cleanLocation(value) {
  const text = cleanText(value, 100);
  if (!text) return null;
  if (/[0-9@/#\\]/.test(text)) return null;
  const parts = text.split(",").map(part => part.trim());
  if (parts.length > 2 || parts.some(part => !/^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,49}$/u.test(part))) return null;
  const streetWords = /\b(street|road|avenue|lane|boulevard|highway|apartment|apt|suite|unit|building|house|drive|court|postal|postcode|zip)\b/i;
  if (streetWords.test(text)) return null;
  return parts.join(", ");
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

async function geocodeCity(label) {
  if (!label) return null;
  try {
    const url = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(label) + "&count=5&language=en&format=json";
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const data = await response.json();
    const results = Array.isArray(data.results) ? data.results : [];
    const parts = label.split(",").map(part => part.trim().toLocaleLowerCase());
    const city = parts[0];
    const country = parts[1];
    const inCountry = country ? results.filter(item => String(item.country || "").toLocaleLowerCase().includes(country)) : results;
    const candidates = inCountry.length ? inCountry : results;
    const match = candidates.find(item => String(item.name || "").toLocaleLowerCase() === city)
      || candidates.find(item => String(item.name || "").toLocaleLowerCase().includes(city))
      || candidates[0];
    if (!match || !Number.isFinite(match.latitude) || !Number.isFinite(match.longitude)) return null;
    return {
      map_lat: Math.round(match.latitude * 10) / 10,
      map_lon: Math.round(match.longitude * 10) / 10
    };
  } catch {
    return null;
  }
}

function hashVisitorKey(value) {
  return crypto.createHash("sha256").update("blinkita13-daily-light:" + value).digest("hex");
}

async function getPublicLights(date) {
  const profiles = await rest(
    "planetarium_public_profiles?select=user_id,public_id,display_name,location_label,map_lat,map_lon,tzolkin_energy,bio,website_url,social_links,show_activity_stats&is_public=eq.true&order=created_at.asc"
  );
  const daily = await rest(
    "planetarium_daily_lights?select=location_label,map_lat,map_lon&reading_date=eq." + encodeURIComponent(date)
  );
  const membershipRows = await rest(
    "planetarium_memberships?select=user_id,current_period_end&status=eq.active"
  );
  const now = Date.now();
  const active = new Set((membershipRows || []).filter(row => !row.current_period_end || new Date(row.current_period_end).getTime() > now).map(row => row.user_id));
  const locationMap = new Map();
  for (const profile of profiles || []) {
    const location = profile.location_label || "Kraj ni naveden";
    const item = locationMap.get(location) || { location, people: [], map_lat: profile.map_lat, map_lon: profile.map_lon };
    if (item.map_lat == null && profile.map_lat != null) item.map_lat = profile.map_lat;
    if (item.map_lon == null && profile.map_lon != null) item.map_lon = profile.map_lon;
    const member = active.has(profile.user_id);
    item.people.push({
      id: profile.public_id,
      name: member ? (cleanText(profile.display_name, 60) || "Član BLINKITA") : "Nečlan",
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
    const item = dailyMap.get(location) || { count: 0, map_lat: row.map_lat, map_lon: row.map_lon };
    item.count += 1;
    if (item.map_lat == null && row.map_lat != null) item.map_lat = row.map_lat;
    if (item.map_lon == null && row.map_lon != null) item.map_lon = row.map_lon;
    dailyMap.set(location, item);
  }
  const locations = [...locationMap.values()].map(item => ({
    location: item.location,
    people_count: item.people.length,
    daily_lights: dailyMap.get(item.location)?.count || 0,
    map_lat: item.map_lat ?? dailyMap.get(item.location)?.map_lat ?? null,
    map_lon: item.map_lon ?? dailyMap.get(item.location)?.map_lon ?? null,
    people: item.people
  }));
  // Include locations that have daily readers but no public profile.
  for (const [location, dailyItem] of dailyMap) {
    if (!locations.some(item => item.location === location)) {
      locations.push({ location, people_count: 0, daily_lights: dailyItem.count, map_lat: dailyItem.map_lat, map_lon: dailyItem.map_lon, people: [] });
    }
  }
  return {
    total_people: (profiles || []).length,
    total_daily_lights: (daily || []).length,
    locations
  };
}

async function getOwnPublicProfile(accessToken) {
  const user = await getAuthenticatedUser(accessToken);
  const rows = await rest(
    "planetarium_public_profiles?select=is_public,display_name,location_label,tzolkin_energy,bio,website_url,show_activity_stats&user_id=eq." + encodeURIComponent(user.id) + "&limit=1"
  );
  return rows?.[0] || null;
}

async function savePublicProfile(accessToken, input) {
  const user = await getAuthenticatedUser(accessToken);
  const rawLocation = cleanText(input.location_label, 100);
  const location = cleanLocation(rawLocation);
  if (rawLocation && !location) {
    const error = new Error("Vnesi samo kraj in državo, brez ulice, hišne številke ali koordinat.");
    error.status = 400;
    throw error;
  }
  const isPublic = input.is_public === true;
  const membership = await rest(
    "planetarium_memberships?select=id,current_period_end&user_id=eq." + encodeURIComponent(user.id) +
    "&status=eq.active&limit=10"
  );
  const now = Date.now();
  const isMember = Array.isArray(membership) && membership.some(row => !row.current_period_end || new Date(row.current_period_end).getTime() > now);
  const mapPoint = await geocodeCity(location);
  const values = {
    user_id: user.id,
    is_public: isPublic,
    display_name: isMember ? cleanText(input.display_name, 60) : null,
    location_label: location,
    map_lat: mapPoint?.map_lat ?? null,
    map_lon: mapPoint?.map_lon ?? null,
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

async function recordDailyLight(accessToken, date, visitorToken, suppliedLocation) {
  let user = null;
  if (accessToken) user = await getAuthenticatedUser(accessToken);
  const hasVisitorToken = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(visitorToken || ""));
  if (!user && !hasVisitorToken) {
    const error = new Error("Za dnevno lučko je potreben veljaven obiskovalni žeton.");
    error.status = 400;
    throw error;
  }
  // Use the same browser token before and after sign-in, avoiding a duplicate daily light.
  const identity = hasVisitorToken ? "visitor:" + visitorToken : "user:" + user.id;
  const visitorKeyHash = hashVisitorKey(identity);
  let location = cleanLocation(suppliedLocation);
  if (suppliedLocation && !location) {
    const error = new Error("Vnesi samo kraj in državo, brez ulice, hišne številke ali koordinat.");
    error.status = 400;
    throw error;
  }
  if (user && !location) {
    const profile = await rest(
      "planetarium_public_profiles?select=location_label,is_public&user_id=eq." + encodeURIComponent(user.id) + "&limit=1"
    );
    if (profile?.[0]?.is_public) location = cleanLocation(profile[0].location_label);
  }
  const mapPoint = await geocodeCity(location);
  await rest("planetarium_daily_lights?on_conflict=reading_date,visitor_key_hash", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      user_id: user?.id || null,
      visitor_key_hash: visitorKeyHash,
      reading_date: date,
      location_label: location,
      map_lat: mapPoint?.map_lat ?? null,
      map_lon: mapPoint?.map_lon ?? null
    })
  });
  return { ok: true, reading_date: date };
}

module.exports = { getPublicLights, getOwnPublicProfile, savePublicProfile, recordDailyLight };
