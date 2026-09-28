# LocalRider — Business Rules and State Machines

Platform verification and operational availability are **separate**. See [product intent](APP_MASTER_PRODUCT_SPEC.md) and [implementation status](CURRENT_IMPLEMENTATION_STATUS.md); this file does not claim all future states are implemented.

## A. Platform verification

Canonical states: `pending`, `approved`, `rejected`, `suspended`.

- `pending`: registered, awaiting LocalEats platform review; not eligible for Pool work.
- `approved`: platform verified; eligible to request online availability.
- `rejected`: verification declined; not eligible.
- `suspended`: previously eligible Rider barred from new Pool work.

The Rider cannot self-approve. Super-LocalAdmin/platform authorization controls verification. A merchant's preferred-shop decision cannot promote a Rider. Current backend protects approved-Rider demotion with `RIDER_DEMOTION_REQUIRES_ATOMIC_GUARD` until an atomic active-assignment guard is ready; do not describe demotion as freely supported. Unknown or legacy `verified` values fail closed.

## B. Operational availability

Canonical product states: `offline`, `online`, `busy`, `paused`. They describe work availability, not verification. `approved + offline` is verified but not accepting new work; `approved + online` may be eligible; `approved + busy` is performing work; `pending + online` is invalid for Pool eligibility. **Only approved + online Riders may receive new LocalEats Pool work.** Going offline must remain allowed even if approval changes. Current Phase 1 API/UI primarily use `is_online` and an open-ended status string; full `busy`/`paused` transitions are not proven implemented.

## C. Optional shop relationship and delivery

Preferred/private connection states are `pending`, `approved`, `rejected`. The Rider submits a six-character alphanumeric merchant code; the merchant decides the shop relationship server-side. Pairing is optional, not platform verification, exclusive ownership, or a prerequisite for future open Pool eligibility. Current connected-shop discovery may require an approved relationship, which is distinct from future Pool rules.

Future mission state must be confirmed by API/database, including atomic claim, pickup, delivering, and approved PIN/QR completion. Browser cache cannot confer a mission or completion. Rider earnings are server-controlled. Do not show Online if the API rejected Online; Verified if backend says pending/rejected/suspended; pairing success, claim, delivery completion, or earnings without authoritative confirmation; or fabricated missions when the API is unavailable.

Apply **REMOVE WORK, DO NOT CREATE WORK** to each state prompt: show the next safe action only when relevant, without hiding safety-critical information.
