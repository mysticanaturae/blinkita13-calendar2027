# BLINKITA MULTIVERSE — Shared Profile API

Status: development implementation committed; database migration, configuration and end-to-end validation remain pending.
Branch: feature/blinkita-multiverse-portal

## 1. Core ownership rules

- `natal_profiles` is the canonical source for personal birth data.
- MY STAR ORIGIN is the canonical application for creating and editing birth data.
- A profile remains owned by its original Supabase Auth user.
- A delegated `edit` permission allows birth-data edits only through MY STAR ORIGIN, and only while the grant is active and applicable to `my-star-origin` or `*`.
- Other applications may read/use permitted profile data but must not write birth-data fields.
- MY BLINKITA manages profiles, permissions, membership, archive and shared navigation; it does not directly edit birth data.
- Profiles are archived using `archived_at`; normal application flows must not hard-delete them.
- Profile selection must never change `natal_profiles.updated_at`.

## 2. Canonical application keys

- `my-star-origin`
- `earth-stars`
- `horoscope`
- `planetarium`
- `my-consciousness`
- `my-blinkita`
- `calendar-2027`

These keys are stable identifiers, not display names.

## 3. API contract

### `GET /api/profiles`

Returns profiles the authenticated user owns or is authorized to view/use, including:
- profile summary and `profile_type`
- ownership indicator
- effective permissions
- archived state
- membership entitlement summary where relevant

Archived profiles are listed for archive management but are not selectable for normal use.

### `POST /api/profiles`

Creates a profile owned by the authenticated user. The server derives `user_id` from the verified access token. The endpoint validates profile quotas and required birth fields.

### `GET /api/profiles/:id`

Returns a profile only after server-side ownership or active `view` permission validation.

### `PATCH /api/profiles/:id`

Birth-data mutation is permitted only when:
1. the caller owns the profile, or has an active `edit` grant;
2. the request originates from the MY STAR ORIGIN application;
3. the grant applies to `my-star-origin` or `*`, if delegated;
4. the profile is not archived.

All changed fields are validated and the mutation is audit logged. Other applications cannot use this endpoint to modify birth data.

### `POST /api/profiles/:id/archive`

Soft archives a profile. It rejects archiving a profile that is currently required as the user's only active/self profile unless a safe replacement has first been selected. Audit the action. No hard delete endpoint is exposed in normal application APIs.

### `POST /api/profiles/:id/restore`

Restores a profile for its owner or an explicitly authorized administrator workflow. Restore does not automatically grant access to other users.

### `GET /api/profile?app_key=<key>`

Returns the selected profile for the specified app, plus the user's eligible profile list and effective permissions. The server validates the app key against the canonical allowlist.

### `POST /api/profile/active`

Body:
```json
{
  "app_key": "horoscope",
  "profile_id": "UUID"
}
```

The server verifies ownership or an active `use` permission scoped to the app or `*`, checks that the profile is not archived, checks membership limits where applicable, then upserts `user_active_profiles`. Selection does not update the profile's `updated_at`.

## 4. Permission semantics

- `view`: read permitted profile information.
- `use`: includes view; allows use in app calculations and features.
- `edit`: includes use and view; allows mutation only through MY STAR ORIGIN.
- A grant applies only when not revoked and not expired.
- App scope is either an exact canonical app key or `*`.
- The server must evaluate effective permission on every request; a previously selected profile does not preserve access after revocation/expiry.
- Grant creation, change, revocation and expiry management are audit logged.
- Ownership is never transferred by sharing.

## 5. Authentication and service-role requirements

- Never accept caller `user_id` as authority from request body, query string or client state.
- Verify the Supabase access token and derive the authenticated user ID server-side.
- Keep the service-role key server-only.
- Because service_role bypasses RLS, every endpoint must independently enforce owner, permission, app scope, expiry, revocation, archive and entitlement checks.
- Return private/no-store cache headers for personal profile responses.
- Validate HTTP method, input shape, UUIDs and app keys; avoid leaking database internals in client errors.

## 6. Backward compatibility and migration

- Do not select the newest profile by `updated_at`; viewing or selecting a profile must not affect content timestamps.
- If there is exactly one eligible owned profile and no active selection, it may be used as a compatibility fallback.
- If multiple eligible profiles exist, prefer the explicitly classified owned `self` profile.
- If no unambiguous self profile exists, require explicit selection rather than guessing.
- Existing rows defaulted to `profile_type = 'other'` remain unchanged until the user classifies them.
- Keep existing app endpoints working during staged migration; switch one app at a time.
- Do not apply the existing shared-profile SQL migration until API implementation, tests and migration ordering are reviewed.

## 7. App-specific data boundaries

- MY STAR ORIGIN owns birth-data editing.
- HOROSCOPE keeps horoscope settings and journal content; journal entries must become profile-scoped.
- EARTH STARS keeps current location separate from immutable birth place and links public presentations to an explicit profile ID with opt-in visibility.
- PLANETARIUM keeps sky/observation preferences and history separate from canonical birth data.
- MY CONSCIOUSNESS keeps Tzolk'in tools and history while using the selected profile where relevant.
- CALENDAR 2027 keeps its own calendar settings and entries while optionally using the selected profile.
- MY BLINKITA coordinates account, profile, permissions, membership and shared archive; app-specific histories remain owned by their respective app domains.

## 8. First implementation stage — committed

The first server-side foundation is now present on this development branch:

- `lib/multiverse-profiles.js`: token authentication wrapper, canonical app-key allowlist, server-only database access, owner/delegate permission checks, app-scoped profile listing, membership-based profile creation limits, and per-app active-profile selection.
- `GET /api/profiles?app_key=<key>`: lists owned profiles and profiles shared with the user for that app scope.
- `POST /api/profiles`: creates an owned profile after input validation and membership quota checks.
- `GET /api/profiles/:id?app_key=<key>`: reads a profile only for its owner or a user with a valid app-scoped view/use/edit grant.
- `POST /api/profile/active`: stores the selected profile for one application after a use-permission check.
- `GET /api/profile?app_key=<key>`: returns the active profile for that application, or a safe unambiguous fallback.
- CORS is restricted to the approved BLINKITA origins; profile responses are private and non-cacheable.
- Legacy shared-profile lookup no longer guesses by most recently updated profile; it returns a profile only when exactly one owned profile exists.
- HOROSCOPE profile selection no longer updates `natal_profiles.updated_at`.

### Activation requirements and known limits

- The SQL migration `20261231130000_blinkita_multiverse_shared_profiles.sql` must be applied before these new endpoints can operate; the new tables and `profile_type` / `archived_at` columns do not yet exist in the live database.
- The new endpoints are committed to the development branch only. No production deployment or Supabase migration has been performed.
- Birth-data editing, profile archive/restore, and the user-interface profile/permission manager are not implemented yet. Owner-managed permission grant/revocation API endpoints are now present as described in section 9.
- End-to-end authorization tests against Supabase remain pending until the migration is applied in a safe test environment.
- Existing legacy callers without an `app_key` receive only an unambiguous single owned profile. Multi-profile app integration must pass its canonical `app_key` and use the active-profile API.

## 9. Permission management stage — committed

The owner-managed permission lifecycle is now implemented on the development branch:

- `GET /api/profiles/:id/permissions`: owner-only list of current and historical grants.
- `POST /api/profiles/:id/permissions`: owner-only grant creation. Requires `granted_to_user_id`, `app_key` (one canonical app key or `*`), `permission_level` (`view`, `use`, `edit`) and optional future `expires_at`.
- `DELETE /api/profiles/:id/permissions?permission_id=<uuid>`: owner-only revocation. Revocation is immediate for subsequent authorization checks.
- Grant replacement and revocation are recorded in `profile_permission_audit`.
- The owner cannot grant permissions to themselves; the profile owner cannot be changed through these endpoints.
- Expired and revoked grants remain in the permission history and are excluded from authorization.

### Operational caveats

- The recipient is currently identified by Supabase Auth user UUID. A safe email-to-user lookup/invitation flow and user interface are not yet implemented.
- Grant creation/replacement and audit insertion currently use sequential server-side database requests, not a single database transaction. A later hardening step should move this lifecycle into a transactional database function or equivalent.
- No live Supabase test has been run because the migration is not applied. Do not treat the endpoints as production-ready until migration, integration tests and UI are complete.

## 10. Email invitation stage — committed

Email-based invitations are now implemented on the development branch:

- `POST /api/profiles/:id/invitations`: profile owner invites an email address with one app scope (or all apps), permission level and expiry (1–30 days; default 7).
- `GET /api/profiles/:id/invitations`: owner lists current and historical invitations.
- `DELETE /api/profiles/:id/invitations?invitation_id=<uuid>`: owner cancels a pending invitation. An accepted invitation must be revoked through the permission-management endpoint instead.
- `POST /api/profile-invitations/accept`: authenticated recipient accepts the invitation.
- Invitation tokens are generated with cryptographic randomness; only SHA-256 hashes are stored. Raw tokens are sent only in the email link.
- Acceptance requires a confirmed Supabase Auth email matching the invited address. The invitation cannot be accepted by its owner.
- SQL function `public.accept_profile_invitation` performs token validation, verified-email matching, permission creation, audit insertion and invitation acceptance atomically.
- Accepted grants are subject to the same app scope, expiry and revocation checks as direct grants.

### Required Vercel environment variables

- `RESEND_API_KEY`: Resend API key used only by the server.
- `BLINKITA_INVITE_FROM`: verified sender address, for example `BLINKITA <info@blinkita.si>` after the sender/domain is verified in Resend.
- `BLINKITA_APP_URL`: optional app base URL; defaults to `https://koledar2027.blinkita.si`.

### Not yet complete

- The acceptance page `/accept-invitation` and the MY BLINKITA invitation UI are not built yet.
- The live database migration has not been applied, and the Resend environment variables have not been configured or tested.
- No production deployment or live email has been performed.
- End-to-end tests remain pending in a separate test environment.

## 11. Invitation acceptance and MY BLINKITA UI — committed

- `GET /api/profile-invitations/preview?token=<raw-token>` validates the high-entropy invitation token and returns only the profile display name, invited email, app scope, permission level and expiry. No raw token or token hash is returned.
- `accept-invitation.html?token=<raw-token>` displays the invitation details, supports sign-in or account creation, and requires an explicit acceptance click.
- Signup redirects back to the same invitation URL so the recipient can confirm their email and return to complete acceptance.
- `my-blinkita/index.html` provides a first management surface: profile list, owner-only invitation creation, invitation history and cancellation of pending invitations.
- The Multiverse landing page now links to MY BLINKITA.

### Remaining validation and known boundaries

- Configure Supabase Auth's allowed redirect URLs to include the exact acceptance page URL.
- Configure the Resend environment variables documented above and verify the sender.
- The new database migrations still need review and application in a non-production/test Supabase environment.
- The acceptance page and dashboard have not yet been exercised against a live test account.
- Profile birth-data editing, archive/restore UI, direct permission editing, and complete membership management remain separate follow-up work.
- The initial dashboard is a functional first pass, not yet a finished account center.

## 12. Security review corrections — committed

A review of the current development implementation found and corrected these issues:

- Planetarium membership was being treated as global BASIC membership for profile quotas. Global profile entitlements now come only from `younique_memberships`; Planetarium remains a separate product membership.
- Archived owned profiles were still appearing in the ordinary active profile list and counted against active profile creation limits. The active list and quota now exclude archived profiles. The legacy single-profile lookup also excludes archived profiles.
- A previously selected profile that has since been archived or whose delegated `use` permission expired/revoked no longer blocks the app from resolving another unambiguous eligible profile.
- Invitation acceptance URLs now use a no-referrer policy to avoid sending the token URL as a referrer.

Permission grant and revoke operations now use database functions in a single transaction. Each operation validates profile ownership, writes the permission change and its audit event atomically. The API server invokes these functions using the service role; direct client execution remains revoked.

New migration:
`supabase/migrations/20261231160000_blinkita_transactional_profile_permissions.sql`

### Security test cases still required

Before applying migrations or deploying, verify at minimum:

1. A user cannot read a profile by guessing its UUID without an active grant.
2. A `view` grant cannot select a profile for `use` or `edit`.
3. A grant for one app does not authorize access in another app; `*` applies to all allowed apps.
4. Expired and revoked grants stop access immediately.
5. Archiving a profile stops both owner and delegate app access.
6. A stale active-profile selection falls back safely or returns no profile; it never returns an inaccessible profile.
7. Only the owner can grant/revoke permissions or create/cancel invitations.
8. An invitation can be accepted only once, before expiry, by a confirmed matching email.
9. A concurrent or repeated invitation acceptance cannot create duplicate active grants.
10. A Planetarium-only subscription does not increase global profile quota.

Regression tests have now been added using Node's built-in test runner (no third-party test dependency):

- `tests/multiverse-profile-access.test.mjs`: owner isolation, permission hierarchy, app scope, wildcard scope, expiry, revocation, archive behavior, stale active-profile fallback, and Planetarium/global membership separation.
- `tests/multiverse-migration-contract.test.mjs`: invitation row locking and one-time acceptance markers, confirmed email matching, hashed token storage, atomic permission/audit writes, and service-role-only RPC grants.
- `.github/workflows/multiverse-security-tests.yml`: runs JavaScript syntax checks and both test files on pushes and pull requests to the development branch.

These are mocked API authorization tests and SQL migration contract tests. They do not replace live Supabase integration tests. GitHub Actions has not yet returned a run for the commits, so the suite is committed but its execution is not yet confirmed. No live invitation acceptance, database migration, or production deployment has occurred.

## 13. Implementation sequence

1. Implement shared server-side authorization helpers and profile endpoints.
2. Add automated tests for ownership, delegated view/use/edit, app scope, expiry, revocation, archive and entitlement boundaries.
3. Migrate MY STAR ORIGIN from direct Supabase table access to the API; replace hard delete with archive.
4. Add per-app active profile selection.
5. Migrate HOROSCOPE and make its journal profile-scoped without losing history.
6. Migrate EARTH STARS, PLANETARIUM, MY CONSCIOUSNESS and CALENDAR 2027.
7. Add the first MY BLINKITA invitation-management UI and acceptance page. (Committed; live validation pending.)
8. Complete API and UI integration tests in a non-production environment.
9. Apply the reviewed database migrations to the intended Supabase environment.
10. Configure Supabase Auth redirects and Resend, then run end-to-end invitation tests.

No production deployment or Supabase migration is authorized by this document.
