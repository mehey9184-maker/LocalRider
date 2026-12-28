# LR-02 — Rider account and shop connection recovery
**29 December 2026 (South Africa). Review only.** This continues LR-01 on the same review branch. Pickup remains the business launch scope. No delivery activation, real rider registration, live API/database writes or production deployment.

## Changes
- A profile save must confirm the exact submitted details and, for an existing profile, its existing rider ID. If a sent request has an uncertain outcome, the app makes one authenticated profile read in the same Firebase session. It does not repeat the save. An unmatched/unavailable read does not claim success.
- Availability must confirm the expected rider ID as well as the desired online state and approval.
- Duplicate connection/shop identities fail validation; pairing feedback reflects the returned status, including an existing approved connection. Invalid server pairing-code responses lead back to the code field.
- The isolated fixture can lose a committed profile save reply, and preserves a previously approved shop connection when the same code is submitted again.

## Release boundaries
The production registration gate stays closed. Walking is not added as a client-only vehicle value: the current Merchant/API and schema contract accepts Road, MTB, E-Bike, Motor. Walking needs coordinated API/schema compatibility and isolated approval/delivery tests first. No canonical server contract was altered.

## Evidence
- All 101 automated tests pass. Production Vite build and TypeScript check pass; rehearsal Vite build passes.
- 390px isolated full-app entry test: signup, lost profile save reply, one profile POST plus one recovery GET, pending approval, manual approval refresh, login/logout; zero external requests and runtime errors.
- 390px full isolated delivery regression: manual/QR pairing, availability, lost claim and handover replies recovered by single reads with no replay, no external traffic, JS errors or horizontal overflow. Existing-approved re-pair feedback and duplicate-response negative cases are not separately browser-tested.
- Existing LR-01 320/390/1440px browser evidence in LR01-DELIVERY-RECOVERY.md remains historical, not a real-device or live-backend result.
- Rehearsal uses fictional accounts and a fake API; it is not real delivery, real email/phone authentication, live merchant approval or physical GPS evidence.

Next: validate server-side walking/cycling eligibility, approvals and revocation in disposable connected Rider/Merchant/API/database fixtures before considering activation. Preserve production pickup.
