# LocalRider — Current Implementation Status

Repository evidence reviewed on 2026-09-28 from `main` baseline `be742f4a4a538cebc17b4c3515380c75243ac77e`. Code presence is not proof of production end-to-end operation or deployment. See [product intent](APP_MASTER_PRODUCT_SPEC.md), [state rules](BUSINESS_RULES_STATE_MACHINE.md), and [RIDER_AUTHORITY.md](../RIDER_AUTHORITY.md).

## IMPLEMENTED (in repository)

- Firebase-authenticated Rider profile registration/load, verification-state UI and refresh, API-backed availability, and fail-closed online gating for pending/rejected/suspended/unknown states. Turning offline remains allowed after verification changes.
- API-backed preferred/private shop connection read and request. Pairing accepts exactly six letters/digits, normalizes to uppercase, and leaves a request pending until merchant approval. QR scanner and manual entry are pairing-related; pairing is described as optional.
- Rider delivery API client functions for available/assigned reads, claim, pickup, delivering, and PIN-based completion. The active app invokes these paths; this does not prove the full production Rider job journey works.
- Production UI says Rider Pool dispatch is “being enabled.” The visual dispatch simulator is limited to Vite development builds, per current code.

## PARTIALLY IMPLEMENTED

- A connected-shop delivery feed and `/api/v1/rider/orders/mine` client path exist; a complete production Rider feed and Customer → Merchant → Rider pickup/delivery journey have not been verified here. Do not call this an open Rider Pool.
- Operational availability currently centers on `is_online`; `status` is typed as a general string. The four-state `offline/online/busy/paused` product model is not enforced end to end in this repository.
- Navigation, tracking, chat, notifications, and delivery UI contain older browser integrations alongside API-backed authority calls; their complete consistency with the new architecture remains unproven.

## PLANNED

- Full LocalEats Rider Pool dispatch, Merchant Request Rider, mission offering, and an end-to-end production job feed with server-authoritative claim, pickup, delivery, and PIN/QR proof confirmation. Existing API client methods are foundations, not evidence that the whole journey is shipped.

## DEFERRED

- Approved-Rider demotion until the backend atomic active-assignment guard exists (`RIDER_DEMOTION_REQUIRES_ATOMIC_GUARD`).
- Any migration of separate legacy telemetry, push, chat, notification, and realtime integrations must be scoped and verified separately; this documentation task does not alter them.

## KNOWN RISK / IMPLEMENTATION CONFLICT

- [RIDER_AUTHORITY.md](../RIDER_AUTHORITY.md) still says “implemented locally / not deployed,” a historical LR2-C marker that does not establish current deployment status after the Phase 1 merge. Verify live state separately.
- `src/types.ts` retains older order-status labels and optional mock/algorithm fields. `src/components/ProfileOnboarding.tsx` contains dispatch, points, route, and voice claims beyond the Phase 1 Pool boundary. These are legacy/ambiguous UI and type evidence, not approval of those product promises.
- `src/lib/supabase.ts`, `src/lib/firebase.ts`, and parts of `src/App.tsx` retain Firestore-compatible and direct browser paths for telemetry, chat, notifications, order-display realtime, or dormant photo sync. Never treat these as authority for verification, pairing, claim, or delivery mutations. Review each path before future changes.
- Root SQL files such as `REPAIR_DB.sql` and `MIGRATION_RIDER_CHAT_MESSAGES.sql` are historical/manual evidence; no repository evidence makes them the authoritative live migration sequence. Do not execute them from this handoff.

## INTENTIONALLY NOT IMPLEMENTED

- Preferred pairing is not mandatory Pool onboarding and does not grant platform approval. The scanner is not a global navigation/FAB scanner.
- No browser-only verification, merchant approval, mission fabrication, claim, delivery completion, or client-calculated earnings authority.
- No Phase 2 dispatch or database action is added by this documentation change.

## Rider recovery study (local branch only)

The rider order adapter checks the assigned rider, shop, order and expected next state before confirming a change. A lost response can trigger one read of the assignment. The app does not queue PINs or replay writes. The bag reference is a visual check only. Completion requires an online server response or a matching read from that service. Order and GPS caches from older builds are discarded. Tracking requires a current pickup or delivery at a connected shop.

Run `npm run practice` with Node 24 for a separate loopback simulation with a synthetic route. Its in-memory assignments and PIN have no authority over real deliveries. The existing approval, shop and Pool restrictions still apply in the rider app. No live deployment, schema change or new grant is included.
