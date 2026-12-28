# LR-03 / LR-04 — connected Rider review and recovery evidence
**29 December 2026, South Africa. Review candidate only.** Production remains pickup-first. No delivery activation, hosted DB, real Firebase sign-in, production changes, merge or Vercel deployment. The owner approved LR-03 and LR-04; LR-04 had no previously defined scope in the retrieved record, so it covers measured recovery/revocation safeguards after LR-03.

## Exact inputs and integration approach
- Rider main verified `fe8bdf226f4b97095a0336c7f3fbe7f7a0e7856a`; existing remote review `3e8b27ef2f2903504dfe7ec112be52ec55c10339` (LR-02, content tree `54547a34bac42a66fe8470964c4288d39203b71f`). Continue that review branch, with its branch-specific Vercel deployment disabled.
- Merchant/API main verified `a62c3d2c283e812c0972fbc0b157ebedf62ac35a`; fresh detached worktree, not the other locally integrated Merchant work. The two companion patches are stored here, **not pushed to Merchant/main**. Apply LR03, then LR04, together to an isolated verified Merchant checkout for review only. Do not merge or deploy either independently.
- Merchant canonical rider access prerequisites identify `vehicle_type` as text; the API currently accepts Road, MTB, E-Bike, Motor. The candidate adds the canonical Walk value and preserves existing meanings. Client UI exposes Walking only in the fixture; real registration and walking selection remain closed until coordinated contract and legal approval. Navigation uses walking mode for verified Walk profiles.
- `claim_delivery_order` and `complete_delivery_order` were found in Merchant's **archived** 20260905000000 integrity SQL. The actual hosted function definitions and schema are not verified. The current onboarding migration provides the real issue_rider_pairing_code function. The new guarded SQL draft is a local reproduction/repair; it must never be applied as a migration or substituted for an actual hosted-schema comparison.

## Verified findings and repairs
1. The isolated archived claim RPC accepted an intentionally inconsistent **collection** row with finding_rider. The candidate scopes API available/mine/order reads to delivery and scopes the reviewed SQL claim and completion to delivery only. Pickup is not a Rider operation. The shop claim lock is strengthened from FOR KEY SHARE to FOR SHARE to serialize ordinary status revocation against claim selection (true multi-connection lock timing is not measured).
2. The real API formerly read rider eligibility separately from its direct order update. A deterministic fixture suspended the rider after the read and before the write; the old route incorrectly advanced the order. The LR04 candidate now calls a guarded atomic SQL RPC, locks the approved rider row and advances the exact assigned delivery in the expected state. Test suspension at the RPC boundary: 403, order unchanged. Existing assigned deliveries may continue if a shop relationship is later revoked but the rider remains approved; new claims after revocation are blocked. This is the existing lifecycle policy, not new approval to operate.
3. The Rider UI now hides stale shop approval when reads fail, supports manual refresh, invalidates earlier shop snapshots around pairing and never automatically repeats a pairing mutation. Existing-approved re-pair feedback is accurate. Failed read, actual revocation and recovery exercised in browser.
4. Delivery confirmation is not a financial receipt. Removed the dormant credited-earnings toast path; no new payout ledger is inferred. Existing history still labels recorded fees, not payouts.

## Reproducible evidence
- Rider suite **102/102**, TypeScript and production build passed; isolated rehearsal build passed.
- Isolated compiled Merchant/API targeted inherited tests **95/95** (riderAccess, orderContract, orderService, launchCapabilityGate, pickupWriteGate).
- `tests/rider-connected/connected-rehearsal.mjs`: **9/9 grouped scenarios** in the final candidate; actual production Rider request/recovery helper, actual Express Merchant/Rider access and order routes, and SQL functions executed by disposable PGlite 0.3.14. Fixture Firebase identity and a limited query adapter replace hosted providers; all network except local Express blocked. No independent PostgreSQL connections, actual Supabase RLS deployment, live database schema or actual Firebase verification tested. SQL execute ACL assertions: anon/authenticated denied, service_role permitted. Two simultaneous HTTP claimant requests serialized by single local engine; exactly one owner, other denied. Wrong PIN rejected; lost success recovered once; repeat completion did not increment total_deliveries twice or award money. Separate historical baseline run reproduced suspension-before-update race.
- Browser at 390px: entry/Walking selection, one profile write + one recovery read, approval and returning sign-in; shop failure, revoked status, re-pair, delivery claim and completion recovery; no external traffic, runtime errors or horizontal overflow in lifecycle. These are mocked browser controls, not a physical phone or hosted API.
- Closed-legal-release build/browser also passed: new registration and Google account creation disabled; existing email login available.
- Preview is the synthetic Rider fixture only, not production app or the connected API/database. No customer, merchant or rider data from production was copied.

## Local replay (only on disposable machine)
Apply `LR03-merchant-api-candidate.patch` then `LR04-merchant-api-candidate.patch` to temporary checkout at the exact Merchant baseline and compile the API with its locked dependencies. Install PGlite 0.3.14 in a separate temporary folder, not the app. In isolated Rider checkout:
```sh
LR_MERCHANT_API_ROOT=/absolute/disposable/merchant/localeats-api \
PGLITE_MODULE=/absolute/disposable/node_modules/@electric-sql/pglite/dist/index.js \
node --experimental-strip-types tests/rider-connected/connected-rehearsal.mjs
```
The test applies the guarded SQL only inside its own in-memory database. It sets delivery capability true only inside the disposable process and restores false. Do not set real deployment flags. Optional baseline advance-race flag is only for the intermediate LR03 API candidate.

## Release blockers and founder next steps
- **Do not merge or activate.** Compare actual authorized staging database RPCs and types with the archived source before creating a new migration and retesting all constraints. Verify independent PostgreSQL transactions, ACLs/role access, and approval races using staging-only identities; maintain default-off gates.
- Test physical phones, real shop/rider approval and location permissions privately after legal/operating approval. Do not claim background push/tracking/chat/photo proof or payouts are supported. The current API confirms deliveries, not an earnings ledger.
- Pickup-first launch remains the priority. Defer wider Rider integration until real vendor demand and separate release approval; no new paid service or Vercel preview needed.
