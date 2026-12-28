# LocalRider database preparation — dormant, not launch authorization

**Status:** Draft for review. No Supabase instance, migration history, live ACL,
application data, infrastructure or capability flags were changed. Keep
`DELIVERY_WRITES_ENABLED` off. Do not copy these files into an automatic deployment
pipeline. Promote only a new, separately approved migration after staging checks.

## Why this exists

Source baseline:
- LocalRider [be742f4](https://github.com/mehey9184-maker/LocalRider/tree/be742f4a4a538cebc17b4c3515380c75243ac77e)
- Merchant/API [4014b1a](https://github.com/mehey9184-maker/LocalEats-Dashboard.2/tree/4014b1a40c39cebf39f14d0a7475e93553a0f841)

The historical Rider root SQL files contained broad chat policies (`USING (true)`,
`WITH CHECK (true)`, or an unverified client-supplied rider role), a public helper
grant, optional duplicate chat tables, and a privileged legacy nudge function.
They are now **comment-only entry points** with the original text retained in
`docs/historical-sql/*.sql.txt`. Never run the archived statements. The presence
of unsafe source SQL is not evidence those policies exist in production.

Canonical schema and security migrations belong to the Merchant/API repository.
Do not recreate or modify its schema here. The checked-in canonical files include:

| Order (follow canonical migration ledger) | Canonical file | Scope |
|---|---|---|
| First | `20260926193602_rider_access_prerequisite.sql` | Profile/connection authority prerequisites; requires exact expected schema and empty rider tables |
| Next | `20260926194744_rider_onboarding_pairing_authority.sql` | Server-authoritative merchant pairing prerequisites and function |
| Next | `20260926202836_rider_pool_verification_authority.sql` | Verification and online availability checks, including empty-table precondition |
| Later | `20261111060000_l2_private_chat_payment_acl.sql` | Removes audited permissive browser chat and payment access; preserves server authority |
| Later | `20261111061600_l2_rider_notification_acl.sql` | Removes dangerous notification table and nudge RPC browser access; preserves server authority |

Those are references, not an instruction to replay migration history. Other
canonical migrations must be considered in their existing order. Their
preconditions are intentionally restrictive; do not edit them or bypass checks
to force success on a populated target.

The optional `order_messages` and `rider_chat_messages` fallback tables are
independent of the canonical `chat_messages` security migration. These are known
only from the archived creation scripts; actual existence, use, dependencies,
publication membership, access and schema have **not** been established. The
Rider baseline reads/writes them directly as a fallback, so runtime compatibility
is a release prerequisite. The inspected API has Rider access/order routes, but
no confirmed participant-authorized chat/nudge endpoint for replacing all legacy
browser chat/notification behavior. The Rider baseline also directly writes
`rider_locations`. This pack intentionally does not open or reintroduce any of
these legacy channels.

## Files in execution order

1. `00_read_only_preflight.sql`: metadata only, read-only transaction. Shows
   database/version/roles, expected tables, columns, RLS policies, effective
   browser and server privileges, and nudge/helper execution grants. No user
   contents are selected. Compare with canonical migrations, independently
   confirm migration ledger and consumers, and investigate any drift.
2. `01_legacy_chat_acl_quarantine.sql`: optional, **explicitly gated** ACL-only
   draft. It acts only on the two archived fallback table names, and only if
   their exact column names, types, nullability, ordinary table/RLS status and
   known permissive policy shapes match. If absent, they remain absent. If
   already quarantined, it is safe to repeat after the same gate. A mismatch
   aborts the entire transaction. Removes known browser table and column grants,
   then exactly known permissive policies; tests effective browser roles
   (including inherited grants) and unchanged effective service privileges.
   It does **not** create/drop a table, change schema columns, read or mutate
   application rows, modify Realtime publication membership, alter unrelated
   grants/roles or enable a capability.

### Operator checklist for a later approved rehearsal

- Verify the **project reference and connection target** in Supabase independently
  before connecting to an isolated disposable staging clone. Record the exact
  schema dump/migration history and app/API commit. Never paste credentials into
  GitHub. A matching database name alone is insufficient (many projects use
  `postgres`). Verify current source against the actual deployed API, and review
  object dependencies and every client that might use legacy chat/notification
  tables, including older installs, Realtime, views and SECURITY DEFINER functions.
- Capture a securely stored pre-change ACL/schema snapshot and backup; test
  rollback/recovery, review table lock impact. Keep incoming delivery writes off.
- Run the metadata preflight. Inspect canonical ACL and nudge RPC state; if the
  canonical migrations are not applied, follow a separately reviewed **canonical**
  change plan. Missing canonical prerequisites or unverified consumers block
  activation. Do not run `REPAIR_DB.sql` or any archived script.
- Confirm the dormant frontend and API keep legacy chat and telemetry closed
  or unavailable until safe APIs exist. Verify `anon` and authenticated
  users cannot read or send across accounts/orders, claim/complete others'
  missions, self-approve, or change earnings. Validate stale/offline/reconnect
  behavior, notification recovery and actual provider delivery before enabling
  anything. Never regrant public chat access to make UI tests pass.
- Only after a separately approved isolated test, set the two transaction-local
  gate values **inside the same reviewed draft transaction**, immediately after
  the existing `BEGIN;` and before the guard. Set
  `localeats.localrider_acl_approved` to literal `true` and
  `localeats.localrider_acl_database` to the independently verified target
  database name. The checked-in draft has neither setting; running it as-is
  fails closed. These guard values prevent accidental execution; they are not
  authorization or an identity proof.
- Verify postconditions in the exact target, rerun preflight and positive/negative
  API/role tests using synthetic users. Compare service access and data counts
  against the isolated baseline. If the target is later approved for production,
  regenerate/review a canonical migration in the Merchant/API repository using
  Supabase CLI migration tooling and record the applied migration ledger;
  no direct production rollout from this folder.

## Rollback

The SQL uses one transaction with bounded lock/statement timeouts. On any guard
or compatibility failure, roll back the whole transaction (an aborted session
may require explicit `ROLLBACK;`); investigate, do not weaken checks. If the
security quarantine has committed and a later client fails, **keep the quarantine**,
disable/hide the legacy feature and keep delivery off. The safe compensation is a
reviewed server-authoritative compatibility fix; do not restore the old policy,
grant public/anon/authenticated access, run archived scripts, or use an ACL
snapshot as an automatic permissive rollback. No app data is changed, so there
is no application-data reversal to execute. Any restore after disaster must
preserve deny-by-default ACLs and undergo the same security review.

## Prerequisites still open (not inferred)

- Read-only actual schema/privilege verification and migration-ledger parity,
  separately authorized. Rehearse all relevant canonical migrations on a
  disposable clone; this draft cannot prove hosted parity, Realtime exposure,
  security-definer dependencies, role inheritance in hosted DB or query cost.
- Server-authoritative participant chat, notification/nudge, and scoped telemetry;
  short retention and resource bounds for GPS. Do not send fake GPS or allow
  location outside active authorized order. Test privacy with two synthetic
  accounts. Preserve customer/merchant pickup-only functions.
- Vehicle values in inspected `riderAccess.ts` are `Road`, `MTB`, `E-Bike`,
  `Motor`. Walking is a product intention, not a currently accepted API value.
  No enum/schema/constraint migration is invented here; verify API contract and
  live schema when walking is eventually approved end-to-end.
- Separate installed-device notifications, GPS, failure/retry, claim race,
  handover and completion/earnings authority rehearsals. No delivery launch.

## Reproduction without a real database

The test runner creates an in-memory PGlite instance per test. It never accepts
a DB URL or credentials. Run from the Rider repository with an isolated local
installation of `@electric-sql/pglite@0.3.15`, without touching Rider dependencies:

```sh
tmp_dir="$(mktemp -d)"
npm install --prefix "$tmp_dir" --no-audit --no-fund @electric-sql/pglite@0.3.15
PGLITE_MODULE="file://$tmp_dir/node_modules/@electric-sql/pglite/dist/index.js" \
  node --test supabase/drafts/localrider/tests/legacy-chat-quarantine.pglite.mjs
```

The suite verifies SQL execution with synthetic roles and seeded private
messages: initial explicit-approval denial, read-only preflight, browser table
and column read/write denial, service read/write and row preservation, rerun,
missing/partially present tables, drift, conflicting inherited access, incorrect
database name, and archived entry points. Physical devices, hosted PostgreSQL,
API/Realtime and other database permissions are **not** verified by this suite.

Primary documentation reviewed:
[Supabase Data API grants and RLS](https://supabase.com/docs/guides/api/securing-your-api),
[Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security),
[Data API exposure change](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).

## LR-03 / LR-04 delivery-scope draft (29 December 2026)

`02_delivery_scope_REVIEW_ONLY.sql` is a guarded, disposable review of archived claim/completion and a proposed atomic advance RPC. It is not a migration and must not be run against hosted databases. See [connected review evidence](../../../docs/rider-review/LR03-LR04-CONNECTED-READINESS.md) and the paired Merchant/API review patches.
