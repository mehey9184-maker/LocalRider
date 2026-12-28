# LR-01 — local delivery recovery reconciliation

Owner-approved scope: improve the actual Rider application, retain current-main UX/authority, R0 incremental external cost. No push, merge, hosted database/API mutation, deployment, or delivery activation.

## Source and reconciliation
- Exact GitHub starting commit: `fe8bdf226f4b97095a0336c7f3fbe7f7a0e7856a`, tree `a6d2e63177af3937eb3e532534d390d515a1bc43`. All 180 tracked files and the signed commit object independently matched Git hashes after retrieval through the authorised GitHub connector.
- Review branch: `review/localeats-updates-20261227` at `00877c2cfb23005bf5b8dd3863e4acb8b49c5ed1`. Merge base `be742f4a4a538cebc17b4c3515380c75243ac77e`; 2 commits ahead and 16 behind main, 35 changes in the comparison. Selectively reconciled the recovery and ownership checks; did not cherry-pick the diverged branch.
- Keep a single authenticated transport, including original same-UID session object fencing, cookie/redirect/cache restrictions, existing UI scopes, explicit opt-in navigation, server-authoritative states and earnings, existing claim/proof safeguards, and closed Rider release gates.
- Bound request/token/response processing (12 seconds per request); a late token cannot dispatch a mutation. A dispatched uncertain command gets at most one scoped read; return success only for the exact order, shop, rider and expected next state. No replay of a claim, PIN, QR or write. An explicit rejection is not converted into success. One command in flight per session UID/order.
- Active/history/detail reads check verified Rider profile ID; do not confuse Firebase UID with the canonical Rider profile ID. Require valid shop scope and delivery-only data. Incomplete legacy mutation calls with no verified assignment context fail closed.
- Performance refactors, old UI/store/transport replacement, practice server, remote telemetry/chat/push, new vehicle types, earnings/payment workflows, SQL/schema and changes to Customer/Merchant/API are intentionally outside LR-01.

## Actual verification
- Exact untouched main: 87/87 unit/regression tests. Candidate: 101/101 (14 new recovery tests). Includes scope mismatch, skipped steps, wrong proof, explicit disabled-gate/approval/claim conflicts, two-rider contention and one handover in a loopback in-memory HTTP fixture, deadline/late token, same-UID session replacement, read-only recovery, and bounded reconciliation.
- Locked dependencies installed via npm ci --ignore-scripts --no-audit --no-fund (924 packages). Vite production and explicit isolated rehearsal builds passed. TypeScript tsc --noEmit passed.
- Repository-wide ESLint was already failing on unchanged main. Both snapshots report the same 43 errors and 13 warnings, compared by relative file, rule, severity and first diagnostic line. No new lint findings. Existing Firebase rule warnings and other legacy lint debt not addressed in LR-01. Production Vite build also warns about large bundles and mixed dynamic/static imports; not a performance benchmark.
- Existing Chromium rehearsal passed at 320, 390 and 1440 CSS pixels with fixture Firebase, fixture API, map and GPS, all external requests blocked, service workers blocked, zero external traffic/page errors/overflow. At 390 CSS px, claim and QR handover each lost the reply after commit: exactly one POST and one GET with confirmed UI feedback. At 320 the competing claim case was exercised. Wrong proof, disabled writes, approval/pairing and disconnected flows were also tested.
- Browser/HTTP fixtures model the contract; they do not prove canonical hosted API atomicity, actual PostgreSQL writes, real Firebase/phone background delivery, GPS, physical QR scans, real payments, earned/paid balances or public delivery. Do not use as launch approval.

## Follow-up
Review this local patch against current remote main before any push. A separate future decision is required for integration/activation. Preserve pickup-only business and the API default-off delivery gate. Do not apply any hosted SQL or enable live delivery from these tests.

## Owner-authorized GitHub handoff (2026-12-29)
Owner subsequently authorized publishing the tested recovery on a review branch only; main and production remain unchanged. The exact review branch is excluded from Vercel Git deployments in vercel.json. No PR/merge/deployment or activation.
