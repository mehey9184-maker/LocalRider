# LocalRider — App Master Product Specification

LocalRider is the operational app for delivery Riders in the LocalEats ecosystem. A Rider registers once, completes platform onboarding, sees verification status, goes online or offline when eligible, may optionally connect to a preferred/private shop, and—when the later Pool journey is delivered—receives and performs delivery work. Pickup navigation and delivery proof must be simple and low-distraction. See [state rules](BUSINESS_RULES_STATE_MACHINE.md), [current status](CURRENT_IMPLEMENTATION_STATUS.md), and [handoff rules](AI_HANDOFF_RULES.md).

## Governing simplicity law

**REMOVE WORK, DO NOT CREATE WORK.** Before adding anything ask: Does the Rider actually need to see it? Does it remove a step or create one? Can the system know instead? Can it appear only when relevant? Is it needed for safety or business correctness? Are we exposing technical complexity? Prefer fewer screens, fields, taps, decisions, repeated actions, and technical concepts without sacrificing safety, security, correctness, auditability, or delivery integrity.

Prioritize large obvious controls, high-contrast verification/availability state, minimal typing and navigation depth, and contextual actions. Avoid dense dashboards, backend jargon, excessive settings or confirmation dialogs, and a permanent global scanner unrelated to the current task. The current scanner is for optional shop pairing, not the main navigation action; future scanning should appear only in a real pairing or delivery-proof step.

## Authority model

- Firebase Auth establishes identity only. The LocalEats API authorizes Rider actions and enforces business rules. Supabase/Postgres holds authoritative Rider profiles, verification, availability, pairing, delivery state, and server-controlled records. The frontend presents confirmed state and sends intent.
- The frontend cannot grant platform or merchant approval, shop ownership, order assignment, dispatch eligibility, delivery transitions, or Rider earnings. No browser-only authority, fabricated mission, or fake success when an API call fails. Cloudinary is the current LocalEats media service, not a Rider authority source.
- Offline/cache display may preserve useful information but cannot claim an online transition, pairing, mission claim, or delivery completion without server confirmation.

## Rider Pool and preferred shops

Platform/Super-LocalAdmin verifies a Rider. A merchant may approve an optional shop-specific preferred/private relationship; this never changes platform verification, makes the Rider merchant-owned, or becomes mandatory for Pool eligibility. Pool missions require an approved, online Rider under server-side eligibility rules. Current connected-shop delivery code is narrower than an open Pool; [status](CURRENT_IMPLEMENTATION_STATUS.md) distinguishes it from Phase 2 dispatch.

Planned journey, not a shipped claim: merchant prepares order → explicitly requests a Rider → API offers eligible Pool work → approved online Rider atomically claims → pickup → travel/delivery → approved PIN/QR proof → server confirms completion. Do not invent merchant assignment of arbitrary platform Riders or client-side claim authority.

## Source-of-truth order

1. Explicit current owner decision.
2. This App Master Product Specification.
3. [Business Rules / State Machine](BUSINESS_RULES_STATE_MACHINE.md).
4. Approved architecture documentation, including [RIDER_AUTHORITY.md](../RIDER_AUTHORITY.md) where current.
5. Existing implementation as evidence, not automatic product intent.
6. Historical notes and chat context.

Surface code/documentation conflicts for owner review instead of silently choosing the code.
