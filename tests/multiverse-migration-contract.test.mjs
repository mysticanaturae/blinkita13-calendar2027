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
  assert.match(starOriginSql, /create or replace function public\.prevent_profile_change_audit_mutation\([\s\S]*?as \$\$[\s\S]*?\$\$;/);
  assert.doesNotMatch(starOriginSql, /prevent_profile_change_audit_mutation\([\s\S]*?as \$\s/);
});
