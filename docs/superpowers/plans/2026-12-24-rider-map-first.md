# LocalRider map-first implementation plan
**Goal:** Reduce work and visual noise for a rider.
**Architecture:** Pure availability projection and destination mapping; existing App and API services continue to own state.
**Tests:** Add red/green policy tests, state/navigation source guards and browser checks (including lost connection, reconnect and verification). Preserve all DB and command tests.
- Implement state selector with explicit network, last confirmed profile and mutation pending state.
- Render stable status strip, map-first home, primary button and secondary activity only; reuse existing SOS and history.
- Map existing routes to Home/Orders/Profile. Place Available/Active/History within Orders; active full-screen navigation retains back route.
- Replace duplicate status/connection panels with one honest status and separate network recovery.
- Build preview only, check exact local build and publish to existing rider-preparation alias; update existing draft, no merge.
