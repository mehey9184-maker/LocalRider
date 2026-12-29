# LocalRide independent rehearsal

LocalRide owns the fleet, approval, shop connections, dispatch and handover records. Each partner keeps its own order, stock, account and payment data. No LocalEats account or deployment is used. Passenger bookings are future LocalRide work.

## Run on loopback only

From the repository root use Node 24, existing app dependencies, pg available to Node and PostgreSQL 17 binaries in PG_BIN. The optional practice browser requires Playwright and CHROMIUM pointing to an existing local Chrome. No production credentials are required.

1. Run `node localride/build.mjs`. The dedicated Vite entry mounts the original React App. Only this build aliases Firebase to the synthetic account chooser, uses the illustrative map and talks to its own origin. Keep build outputs private.
2. Run `node localride/db.cjs` to initialise or reopen the isolated cluster on 127.0.0.1 port 55890. Keep the ignored .env.localride-full directory private.
3. Run `node localride/verify.cjs` for a disposable schema check on port 4914.
4. For a persistent run, supply RIDE_PARTNERS to the server process as a JSON object mapping each company name to a distinct random secret of at least 32 characters. Run `node localride/server.cjs` on 4904. Provide only that company's secret to its backend. Never put this secret in a browser. The separate local workspace launcher supplies a fresh key for LocalMarket and starts both services.
5. Use `node localride/practice-browser.cjs` for a temporary browser with a simulated practice shop position. The normal arrival policy requires a fresh, accurate, nearby fix. This browser allows only the loopback rider origin. Do not use real addresses, real location or personal data. Sign out to change practice accounts.

## Server contract

Send a partner bearer token to PUT or GET /v1/deliveries/:reference. PUT accepts shop, store, pickup, destination, area, parcels and bulky. Identical retries reuse a trip. Conflicting payloads fail. PATCH accepts action (pause, resume, cancel) and the current version before pickup. Agency is determined by the token, never a browser field. The partner owns the choice to dispatch a ready order and must restrict the pickup code to the merchant and delivery code to the buyer.

Rider endpoints under /api/v1/rider require a separate short-lived practice session. Only approved online riders with a provisioned shop can claim. Bulky jobs need the practice van. This pilot permits one active job. The e-bike starts paired to fashion. Code 110002 requests a pending general shop connection. Vehicle changes require separate review. Approval, suspension, and shop approval are provisioned fixtures, with no real verification or approval service. Shop proximity is checked by the React UI, not attested by the server. The server checks rider ownership and separate six-digit shop and customer proofs. A lost mutation response triggers one owned-trip read, never a second write.

This is a local test service. Practice identities are selectable by anyone at the machine. Never expose these ports. Do not deploy this server or publish the practice build. No real payment, earnings, notifications, chat, live GPS tracking, passenger booking or production onboarding is implemented here.
