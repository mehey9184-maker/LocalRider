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

## Rider recovery study (local branch only)

The rider order adapter checks the assigned rider, shop, order and expected next state before confirming a change. A lost response can trigger one read of the assignment. The app does not queue PINs or replay writes. The bag reference is a visual check only. Completion requires an online server response or a matching read from that service. Order and GPS caches from older builds are discarded. Tracking requires a current pickup or delivery at a connected shop.

Run `npm run practice` with Node 24 for a separate loopback simulation with a synthetic route. Its in-memory assignments and PIN have no authority over real deliveries. The existing approval, shop and Pool restrictions still apply in the rider app. No live deployment, schema change or new grant is included.
