import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dailyLightSql = await readFile(
  new URL("../supabase/migrations/20270101090000_planetarium_daily_light_identity.sql", import.meta.url),
  "utf8"
);
const invitationSql = await readFile(
  new URL("../supabase/migrations/20261231150000_blinkita_profile_invitations.sql", import.meta.url),
  "utf8"
);
const starOriginSql = await readFile(
  new URL("../supabase/migrations/20261231170000_blinkita_star_origin_profile_audit.sql", import.meta.url),
  "utf8"
);
const permissionSql = await readFile(
  new URL("../supabase/migrations/20261231160000_blinkita_transactional_profile_permissions.sql", import.meta.url),
  "utf8"
);


test("daily light RPC is invoker-only and restricted to the trusted server role", () => {
  assert.match(dailyLightSql, /security invoker/i);
  assert.match(dailyLightSql, /set search_path = ''/i);
  assert.match(dailyLightSql, /revoke all on function public\.record_planetarium_daily_light\([^)]+\)\s+from public, anon, authenticated/i);
  assert.match(dailyLightSql, /grant execute on function public\.record_planetarium_daily_light\([^)]+\)\s+to service_role/i);
  assert.doesNotMatch(dailyLightSql, /security definer/i);
});

test("invitation acceptance locks the invitation row against concurrent reuse", () => {
  assert.match(invitationSql, /where token_hash\s*=\s*p_token_hash\s+for update/i);
  assert.match(invitationSql, /accepted_at\s+is not null/i);
  assert.match(invitationSql, /set accepted_at\s*=\s*now\(\)/i);
});

test("invitation acceptance requires a confirmed matching email", () => {
  assert.match(invitationSql, /email_confirmed_at/i);
  assert.match(invitationSql, /lower\(trim\(v_user_email\)\)\s*<>\s*lower\(trim\(v_invitation\.invited_email\)\)/i);
});

test("invitation tokens are stored as hashes, not plaintext", () => {
  assert.match(invitationSql, /token_hash\s+text\s+not null\s+unique/i);
  assert.doesNotMatch(invitationSql, /token\s+text\s+not null/i);
});

test("invitation acceptance creates permission and audit in the same function", () => {
  assert.match(invitationSql, /create or replace function public\.accept_profile_invitation/i);
  assert.match(invitationSql, /insert into public\.profile_permissions/i);
  assert.match(invitationSql, /insert into public\.profile_permission_audit/i);
  assert.match(invitationSql, /update public\.profile_invitations/i);
});

test("invitation acceptance RPC is executable only by service_role", () => {
  assert.match(invitationSql, /revoke all on function public\.accept_profile_invitation\(text, uuid\) from public, anon, authenticated/i);
  assert.match(invitationSql, /grant execute on function public\.accept_profile_invitation\(text, uuid\) to service_role/i);
});

test("permission grant and revoke each write audit events transactionally", () => {
  assert.match(permissionSql, /create or replace function public\.grant_profile_permission/i);
  assert.match(permissionSql, /create or replace function public\.revoke_profile_permission/i);
  assert.match(permissionSql, /for update/i);
  assert.match(permissionSql, /insert into public\.profile_permission_audit/i);
  assert.match(permissionSql, /begin;/i);
  assert.match(permissionSql, /commit;/i);
});

test("permission lifecycle RPCs are not executable by browser roles", () => {
  assert.match(permissionSql, /revoke all on function public\.grant_profile_permission\(uuid,uuid,uuid,text,text,timestamptz\) from public, anon, authenticated/i);
  assert.match(permissionSql, /revoke all on function public\.revoke_profile_permission\(uuid,uuid,uuid\) from public, anon, authenticated/i);
  assert.match(permissionSql, /grant execute on function public\.grant_profile_permission\(uuid,uuid,uuid,text,text,timestamptz\) to service_role/i);
  assert.match(permissionSql, /grant execute on function public\.revoke_profile_permission\(uuid,uuid,uuid\) to service_role/i);
});

test("MY STAR ORIGIN birth-data changes are audited transactionally", () => {
  assert.match(starOriginSql, /create table if not exists public\.profile_change_audit/i);
  assert.match(starOriginSql, /create or replace function public\.create_natal_profile_from_star_origin/i);
  assert.match(starOriginSql, /create or replace function public\.update_natal_profile_from_star_origin/i);
  assert.ok(starOriginSql.includes("action in ('birth_profile_created','birth_profile_updated','profile_archived','profile_restored')"));
  assert.match(starOriginSql, /insert into public\.profile_change_audit/i);
  assert.match(starOriginSql, /before update or delete on public\.profile_change_audit/i);
  assert.match(starOriginSql, /PROFILE_CHANGE_AUDIT_IS_APPEND_ONLY/i);
  assert.match(starOriginSql, /as \$\$[\s\S]*?birth_profile_created[\s\S]*?end;\n\$\$;/i);
  assert.match(starOriginSql, /for update/i);
  assert.match(starOriginSql, /app_key = 'my-star-origin'/i);
  assert.match(starOriginSql, /permission_level = 'edit'/i);
});

test("MY STAR ORIGIN archive is soft-delete and service-role only", () => {
  assert.match(starOriginSql, /create or replace function public\.archive_natal_profile_from_star_origin/i);
  assert.match(starOriginSql, /set archived_at = now\(\)/i);
  assert.match(starOriginSql, /delete from public\.user_active_profiles/i);
  assert.match(starOriginSql, /grant execute on function public\.create_natal_profile_from_star_origin\(uuid,jsonb\) to service_role/i);
  assert.match(starOriginSql, /grant execute on function public\.archive_natal_profile_from_star_origin\(uuid,uuid\) to service_role/i);
});

test("delegated birth-data edits are limited to MY STAR ORIGIN and active edit grants", () => {
  assert.match(starOriginSql, /pp\.app_key = '\*' or pp\.app_key = 'my-star-origin'/i);
  assert.match(starOriginSql, /pp\.permission_level = 'edit'/i);
  assert.match(starOriginSql, /pp\.revoked_at is null/i);
  assert.match(starOriginSql, /pp\.expires_at is null or pp\.expires_at > now\(\)/i);
});

test("MY STAR ORIGIN restore is owner-only, audited, and service-role only", () => {
  assert.match(starOriginSql, /create or replace function public\.restore_natal_profile_from_star_origin/i);
  assert.match(starOriginSql, /profile_restored/i);
  assert.match(starOriginSql, /set archived_at = null, updated_at = now\(\)/i);
  assert.match(starOriginSql, /where id = p_profile_id\s+and user_id = p_actor_user_id\s+and archived_at is not null/i);
  assert.match(starOriginSql, /grant execute on function public\.restore_natal_profile_from_star_origin\(uuid,uuid\) to service_role/i);
});

const databaseHardeningSql = await readFile(
  new URL("../supabase/migrations/20270101100000_harden_public_trigger_function_privileges.sql", import.meta.url),
  "utf8"
);

test("public trigger-only signup function cannot be called through the Data API", () => {
  assert.match(databaseHardeningSql, /revoke all on function public\.younique_handle_new_user\(\)\s+from public, anon, authenticated/i);
  assert.match(databaseHardeningSql, /grant execute on function public\.younique_handle_new_user\(\)\s+to service_role/i);
  assert.match(databaseHardeningSql, /PostgreSQL checks EXECUTE permission when CREATE TRIGGER is issued/i);
});

test("Planetarium membership timestamp trigger has a fixed empty search path", () => {
  assert.match(databaseHardeningSql, /alter function public\.set_planetarium_memberships_updated_at\(\)\s+set search_path = ''/i);
});

test("payment webhook event table is restricted to server-side processing", () => {
  assert.match(databaseHardeningSql, /revoke all on table public\.planetarium_payment_events from public, anon, authenticated/i);
  assert.match(databaseHardeningSql, /grant select, insert, update, delete on table public\.planetarium_payment_events to service_role/i);
});



const sharedProfilesSql = await readFile(new URL("../supabase/migrations/20261231130000_blinkita_multiverse_shared_profiles.sql", import.meta.url), "utf8");
const profileApiSource = await readFile(new URL("../lib/multiverse-profiles.js", import.meta.url), "utf8");
const premiumUiSource = await readFile(new URL("../premium/index.html", import.meta.url), "utf8");

test("natal profile data is accessed through the authenticated server API only", () => {
  assert.ok(sharedProfilesSql.includes("revoke all on table public.natal_profiles from public, anon, authenticated;"));
  assert.ok(sharedProfilesSql.includes('drop policy if exists "Planetarium members and owner can update own natal profiles"'));
});

test("profile API validation matches database name and required location constraints", () => {
  assert.ok(profileApiSource.includes("name.length>70"));
  assert.ok(profileApiSource.includes("values.latitude===null"));
  assert.ok(profileApiSource.includes("values.longitude===null"));
  assert.ok(profileApiSource.includes("!values.time_zone"));
  assert.ok(profileApiSource.includes("lat===null"));
  assert.ok(profileApiSource.includes("lon===null"));
  assert.ok(premiumUiSource.includes("name.length>70"));
});

test("daily light records are not directly writable through browser Data API roles", () => {
  assert.ok(dailyLightSql.includes("revoke all on table public.planetarium_daily_lights from public, anon, authenticated;"));
});

test("invitation acceptance verifies the invitation owner actually owns the profile", () => {
  assert.ok(invitationSql.includes("user_id = v_invitation.owner_user_id"));
  assert.ok(invitationSql.includes("INVITATION_PROFILE_OWNER_MISMATCH"));
});

test("birth-profile SQL pins search paths and enforces existing schema constraints", () => {
  assert.ok(starOriginSql.includes("set search_path = pg_catalog, public, auth"));
  assert.ok(starOriginSql.includes("set search_path = ''"));
  assert.ok(starOriginSql.includes("char_length(trim(p_payload->>'profile_name')) > 70"));
});


test("profile audit trigger function has a valid dollar-quoted body", () => {
  assert.match(starOriginSql, /create or replace function public\\.prevent_profile_change_audit_mutation\\([\\s\\S]*?as \\$\\$[\\s\\S]*?\\$\\$;/);
  assert.doesNotMatch(starOriginSql, /prevent_profile_change_audit_mutation\\([\\s\\S]*?as \\$\\s/);
});
