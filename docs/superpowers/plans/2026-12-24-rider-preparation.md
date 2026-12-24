# LocalRider Preparation Implementation Plan

**Goal:** Make existing rider flows safe and understandable before launch.
**Architecture:** Firebase identity and existing LocalEats API remain authoritative; retain local-only navigation while server telemetry/chat/push are not authorized. Scope requests to current identity.
**Tech Stack:** React, TypeScript, Vite, Firebase, Supabase SQL drafts.
**Spec:** docs/superpowers/specs/2026-12-24-rider-preparation-design.md

## Global constraints
No remote SQL, production changes, real orders, notification sends, delivery enablement, paid services or unapproved merges. Preserve existing brand and state machine.

## Tasks
- [ ] Security adapter and chat: test malformed/mismatched confirmations and stale account, remove legacy direct transport. Keep UI fail-closed.
- [ ] UX component polish: retain visual identity, remove false payout/metrics, readable touch targets, reduced motion.
- [ ] App lifecycle: test identity-scoped single flight, one visible GPS watch, bounded refresh, no replay. Wire API-only reads, stale-response guards and honest confirmation.
- [ ] Dormant SQL: inspect canonical migrations, guarded ACL, negative and positive local Postgres cases; archive unsafe historical SQL without running it.
- [ ] Integration: inherited and new tests, build, source review, narrow/mobile preview and replay with no live connections, report remaining launch gates.
