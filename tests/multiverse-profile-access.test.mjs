import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

// The authorization tests use a mocked fetch implementation. Supply dummy
// server credentials before loading the module so its configuration guard
// does not fail before the mock database can be exercised.
process.env.SUPABASE_URL ||= "https://unit-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test-service-role";

const require = createRequire(import.meta.url);
const profiles = require("../lib/multiverse-profiles.js");

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROFILE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function response(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}
function installDb(fixtures = {}) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    const table = parsed.pathname.split("/").pop();
    const query = Object.fromEntries(parsed.searchParams.entries());
    calls.push({ table, query, options });
    let rows = fixtures[table] || [];
    if (query.id?.startsWith("eq.")) rows = rows.filter(r => r.id === query.id.slice(3));
    if (query.user_id?.startsWith("eq.")) rows = rows.filter(r => r.user_id === query.user_id.slice(3));
    if (query.profile_id?.startsWith("eq.")) rows = rows.filter(r => r.profile_id === query.profile_id.slice(3));
    if (query.granted_to_user_id?.startsWith("eq.")) rows = rows.filter(r => r.granted_to_user_id === query.granted_to_user_id.slice(3));
    if (query.app_key?.startsWith("eq.")) rows = rows.filter(r => r.app_key === query.app_key.slice(3));
    if (query.revoked_at === "is.null") rows = rows.filter(r => !r.revoked_at);
    if (query.archived_at === "is.null") rows = rows.filter(r => !r.archived_at);
    if (query.or) {
      const allowed = [...query.or.matchAll(/app_key\.eq\.([^,)]+)/g)].map(m => m[1]);
      rows = rows.filter(r => allowed.includes(r.app_key));
    }
    if (query.select === "id" && table === "natal_profiles") rows = rows.map(r => ({ id: r.id }));
    return response(rows);
  };
  return calls;
}
function profile(overrides = {}) {
  return {
    id: PROFILE, user_id: USER_B, profile_name: "Test profile",
    profile_type: "self", archived_at: null, created_at: "2026-01-01T00:00:00Z",
    ...overrides
  };
}
function grant(overrides = {}) {
  return {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", profile_id: PROFILE,
    granted_to_user_id: USER_A, app_key: "horoscope",
    permission_level: "use", expires_at: null, revoked_at: null,
    created_at: "2026-01-01T00:00:00Z", ...overrides
  };
}

test("a user cannot read another owner's profile by guessing its UUID", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "view"),
    error => error.status === 403
  );
});

test("view permission does not authorize use or edit", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ permission_level: "view" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "use"),
    error => error.status === 403
  );
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ permission_level: "view" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "edit"),
    error => error.status === 403
  );
});

test("app-scoped permissions do not authorize another app", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ app_key: "earth-stars" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "view"),
    error => error.status === 403
  );
});

test("wildcard permission authorizes an allowed app", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ app_key: "*" })] });
  const result = await profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "use");
  assert.equal(result.permission_level, "use");
  assert.equal(result.is_owner, false);
});

test("expired permissions do not authorize access", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ expires_at: "2000-01-01T00:00:00Z" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "view"),
    error => error.status === 403
  );
});

test("archived profiles are inaccessible even to their owner", async () => {
  installDb({ natal_profiles: [profile({ user_id: USER_A, archived_at: "2026-12-01T00:00:00Z" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "view"),
    error => error.status === 404
  );
});

test("revoked permissions do not authorize access", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ revoked_at: "2026-12-01T00:00:00Z" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "horoscope", "view"),
    error => error.status === 403
  );
});

test("a stale active profile selection falls back to an unambiguous owned profile", async () => {
  const owned = profile({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", user_id: USER_A, profile_type: "self" });
  installDb({
    user_active_profiles: [{ user_id: USER_A, app_key: "horoscope", profile_id: PROFILE }],
    natal_profiles: [profile(), owned],
    profile_permissions: []
  });
  const result = await profiles.getActiveProfileForApp(USER_A, "horoscope");
  assert.equal(result.id, "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
  assert.equal(result.user_id, USER_A);
});

test("Planetarium membership is not queried for global profile entitlement", async () => {
  const calls = installDb({
    natal_profiles: [{ id: PROFILE, user_id: USER_A }],
    younique_memberships: [],
    planetarium_memberships: [{ user_id: USER_A, status: "active", current_period_end: null }]
  });
  await assert.rejects(
    profiles.createOwnedProfile(USER_A, {
      profile_name: "Additional profile", profile_type: "family",
      birth_date: "2000-01-01", birth_local_time: "12:00", birth_place: "Belize"
    }),
    error => error.status === 403
  );
  assert.equal(calls.some(call => call.table === "planetarium_memberships"), false);
});


test("an explicit edit grant can edit a birth profile through MY STAR ORIGIN", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ app_key: "my-star-origin", permission_level: "edit" })] });
  const result = await profiles.getAccessibleProfile(USER_A, PROFILE, "my-star-origin", "edit");
  assert.equal(result.permission_level, "edit");
  assert.equal(result.is_owner, false);
});

test("an MY STAR ORIGIN-only edit grant cannot edit through another app", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ app_key: "my-star-origin", permission_level: "edit" })] });
  await assert.rejects(
    profiles.getAccessibleProfile(USER_A, PROFILE, "earth-stars", "edit"),
    error => error.status === 403
  );
});

test("a wildcard edit grant remains subject to the MY STAR ORIGIN write endpoint boundary", async () => {
  installDb({ natal_profiles: [profile()], profile_permissions: [grant({ app_key: "*", permission_level: "edit" })] });
  const result = await profiles.getAccessibleProfile(USER_A, PROFILE, "my-star-origin", "edit");
  assert.equal(result.permission_level, "edit");
  assert.equal(result.is_owner, false);
});
