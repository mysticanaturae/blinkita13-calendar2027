import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.SUPABASE_URL ||= "https://unit-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test-service-role";

const require = createRequire(import.meta.url);
const horoscope = require("../lib/horoscope.js");

const USER = "11111111-1111-4111-8111-111111111111";
const PROFILE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function response(data) {
  return { ok: true, status: 200, json: async () => data };
}

test("Horoscope resolves the app-selected shared profile", async () => {
  const natal = {
    id: PROFILE, user_id: USER, profile_name: "Primary",
    profile_type: "self", birth_date: "1978-03-10",
    birth_local_time: "00:55", birth_place: "Ljubljana",
    archived_at: null
  };
  const calls = [];
  globalThis.fetch = async url => {
    const parsed = new URL(url);
    const table = parsed.pathname.split("/").pop();
    calls.push(table);
    if (table === "user_active_profiles") return response([{ profile_id: PROFILE }]);
    if (table === "natal_profiles") return response([natal]);
    return response([]);
  };

  const state = await horoscope.getState(USER, "2026-12-31");
  assert.equal(state.natal_profile.id, PROFILE);
  assert.equal(state.profile.natal_profile_id, PROFILE);
  assert.equal(state.profile.birth_date, natal.birth_date);
  assert.equal(calls.includes("user_active_profiles"), true);
});

test("Planetarium subscription does not grant global Horoscope membership", async () => {
  const calls = [];
  globalThis.fetch = async url => {
    const table = new URL(url).pathname.split("/").pop();
    calls.push(table);
    if (table === "younique_memberships") return response([]);
    if (table === "planetarium_memberships") {
      return response([{ status: "active", current_period_end: null }]);
    }
    return response([]);
  };

  const tier = await horoscope.access(USER);
  assert.equal(tier.tier, "FREE");
  assert.equal(tier.isPremium, false);
  assert.equal(calls.includes("planetarium_memberships"), false);
});
