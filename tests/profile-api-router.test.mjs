import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.SUPABASE_URL ||= "https://unit-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test-service-role";

const require = createRequire(import.meta.url);
const router = require("../api/[...path].js");
const { resolveRoute, routeHandlers } = router;
const profileId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("profile API catch-all preserves every existing public route", () => {
  const cases = [
    [["profile-invitations", "accept"], "profileInvitationsAccept", undefined],
    [["profile-invitations", "preview"], "profileInvitationsPreview", undefined],
    [["profile", "active"], "profileActive", undefined],
    [["profile"], "profileIndex", undefined],
    [["profiles"], "profilesIndex", undefined],
    [["profiles", profileId], "profilesDetail", profileId],
    [["profiles", profileId, "invitations"], "profilesInvitations", profileId],
    [["profiles", profileId, "permissions"], "profilesPermissions", profileId],
    [["profiles", profileId, "restore"], "profilesRestore", profileId]
  ];
  for (const [path, handler, id] of cases) {
    const resolved = resolveRoute(path);
    assert.ok(resolved, path.join("/"));
    assert.equal(resolved.handler, handler, path.join("/"));
    assert.equal(resolved.id, id);
    assert.equal(typeof routeHandlers[handler], "function", handler + " must be statically bundled");
  }
});

test("profile API catch-all rejects unknown and malformed routes", () => {
  assert.equal(resolveRoute(["profiles", profileId, "unknown"]), null);
  assert.equal(resolveRoute(["not-a-profile-route"]), null);
  assert.equal(resolveRoute(["profiles", "%E0%A4%A"]), null);
});
