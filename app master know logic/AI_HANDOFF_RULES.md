# LocalRider — AI / Developer Handoff Rules

Before changing architecture, Rider lifecycle, verification, operational availability, preferred pairing, dispatch, delivery states, permissions, pricing/earnings, or business workflow, **read every relevant file in this `app master know logic/` directory**, [AGENTS.md](../AGENTS.md), and [RIDER_AUTHORITY.md](../RIDER_AUTHORITY.md).

1. Follow the [source-of-truth order](APP_MASTER_PRODUCT_SPEC.md#source-of-truth-order). Inspect current implementation and Git state; code is evidence, not automatic product truth. Stop and report conflicts rather than inventing a rule.
2. Do not rebuild working systems from scratch, discard existing work, or introduce Phase 2 Pool dispatch into Phase 1 cleanup. Preserve working logic unless explicitly changing it.
3. Keep Firebase as identity, LocalEats API as business boundary, and Supabase as authoritative storage. No client verification, assignment, earnings, or delivery-state authority; no fake success or browser fallback authority.
4. Update master docs when an approved rule changes. Keep [status](CURRENT_IMPLEMENTATION_STATUS.md) honest about implemented, partial, planned, deferred, and risky behavior. Historical SQL files are evidence only, not permission to run them.
5. Test the actual Rider journey and failure cases appropriate to a change. Report exact changes and remaining gaps. Never claim a test, deployment, migration, database action, or live journey occurred unless it did.
6. Apply **REMOVE WORK, DO NOT CREATE WORK**: minimize screens, taps, typing, and distraction while preserving safety, auditability, and delivery correctness. Keep pairing scanner contextual and optional.
