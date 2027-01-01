import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { resolveRoute } = require("../api/[...path].js");
const profileId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("profile API catch-all preserves every existing public route", () => {
  const cases = [
    [["profile-invitations", "accept"], "profile-invitations-accept", undefined],
    [["profile-invitations", "preview"], "profile-invitations-preview", undefined],
    [["profile", "active"], "profile-active", undefined],
    [["profile"], "profile-index", undefined],
    [["profiles"], "profiles-index", undefined],
    [["profiles", profileId], "profiles-detail", profileId],
    [["profiles", profileId, "invitations"], "profiles-invitations", profileId],
    [["profiles", profileId, "permissions"], "profiles-permissions", profileId],
    [["profiles", profileId, "restore"], "profiles-restore", profileId]
  ];
  for (const [path, handler, id] of cases) {
    const resolved = resolveRoute(path);
    assert.ok(resolved, path.join("/"));
    assert.ok(resolved.handler.endsWith("/" + handler), path.join("/"));
    assert.equal(resolved.id, id);
  }
});

test("profile API catch-all rejects unknown and malformed routes", () => {
  assert.equal(resolveRoute(["profiles", profileId, "unknown"]), null);
  assert.equal(resolveRoute(["not-a-profile-route"]), null);
  assert.equal(resolveRoute(["profiles", "%E0%A4%A"]), null);
});
