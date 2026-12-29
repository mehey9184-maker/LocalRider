# LocalEats Rider authority

## LR2-C status

**IMPLEMENTED LOCALLY / NOT DEPLOYED**

The Rider App access-authority path is:

`Firebase Auth -> Rider App -> LocalEats API -> Supabase server authority`

Firebase supplies the signed-in Rider identity and ID token. The browser sends that token to the LocalEats API as `Authorization: Bearer fb-<token>`. The API, not browser database access, owns Rider profile, availability, connection, pairing, and delivery authorization decisions.

## API-owned Rider access

- `GET /api/v1/rider/profile` loads the canonical Rider profile.
- `POST /api/v1/rider/profile` creates or updates only `full_name`, `phone`, and `vehicle_type`.
- `PATCH /api/v1/rider/availability` changes `is_online` and must confirm the requested value.
- `GET /api/v1/rider/connections` returns canonical merchant relationships.
- `POST /api/v1/rider/connections/request` sends a six-character alphanumeric invitation code. Sending an invitation is not approval.
- Connection states are `pending`, `approved`, or `rejected`. A merchant must approve the Rider; the Rider cannot self-approve or self-disconnect during the pilot.
- Available missions, mission claims, pickup, delivery start, and delivery completion remain authoritative through `src/services/riderDeliveryBackend.ts` and the LocalEats API.

Fake/local Rider authentication, fake Rider profiles, instant verification, hardcoded Rider GPS fallbacks, and browser-owned pairing authority have been removed from the active production path. Direct browser access to `rider_profiles` is no longer used for profile reads/writes, verification, availability, or profile GPS. Direct browser access to `rider_connections` is no longer used for relationship reads, pairing, approval, status, disconnect, or capacity checks.

## Separate legacy browser database subsystems still present

These have not been migrated by LR2-C and must not be described as API-authoritative:

- `rider_locations` is still used for actual-device-GPS telemetry during an active delivery.
- Push-token persistence remains a separate browser integration.
- Chat, notifications, and some order-display realtime subscriptions remain separate legacy browser integrations.
- A dormant profile-photo storage helper still contains legacy `rider_profiles` synchronization, but LR2-C parks profile-photo persistence and the active Rider App does not call that path.

The legacy visual dispatch simulator is restricted to Vite development builds. It is not rendered or executed in production and does not call the Rider authority or delivery mutation APIs.

## 2026-12-24 — dormant preparation candidate
The current candidate removes the active legacy location queue, direct rider notification/order Realtime listeners, legacy chat transport, automatic unscoped push-token registration, raw proof-photo upload and fake support/earnings/QR controls. Map location is **local device navigation only**, and is paused when hidden, offline as rider, or unapproved. Remote tracking, chat, background push, photo proof, refunds/payment/reward workflows remain unavailable until separate authorized API and database contracts exist. Existing external navigation is rider-initiated; public automatic route endpoint requests and eager tile downloads are removed. Cache tiles only on demand or deliberate offline-map download. Direct-line indicators are not road routes.

The code passes only isolated rehearsals, not live delivery acceptance. API default-off delivery write gate is unchanged in Merchant/API. Canonical migration history is in the Merchant/API repository. See `supabase/drafts/localrider/README.md`; historical Rider SQL scripts are comment-only pointers, not deployment instructions. No hosted database changes.

## Separate local LocalRide rehearsal

The owner has separated LocalRide from LocalMarket and LocalEats. See [the independent practice contract](localride/README.md). Only the localride build uses this loopback service and selectable synthetic identities. The original hosted authentication, legal release gate and live delivery settings remain unchanged. The normal client now invokes browser fetch without a custom receiver.
