# LocalRider — owner-approved preparation boundaries

Read RIDER_AUTHORITY.md and docs/superpowers/specs/2026-12-24-rider-preparation-design.md before modifying.
- Pickup-only LocalEats remains the current business; Rider preparation is not delivery activation.
- Preserve original LocalRider brand. Keep text, buttons, maps, order states and money truthful; remove unneeded simulations from the real UI, not from documented historical evidence.
- Firebase identity and server-verified rider, approval, shop and order ownership are authoritative. Never infer a credit, payment, pairing, delivery confirmation or valid GPS from browser state.
- No direct browser writes to delivery-related tables; chat, push, telemetry and photo proof need verified server contracts before use.
- Use the LocalSkills backender/security, UX, product strategy and engineering delivery guidance. R0 budget, isolated preview and disposable fixtures first.
- Never deploy live SQL files or delivery flags merely because they exist. Review the dormant draft folder and current canonical Merchant migrations, validate actual schema/roles, test in independently identified staging, obtain specific activation approval.
- Avoid guessing coordinates or sending private customer destination to a public routing service; only explicit opt-in supported navigation. Walking/cycling contract must be coordinated across API and schema before onboarding.
- Never run test-rider-backend.ts or adapter-test.js against unverified configured backends. Use safe node tests and disposable SQL test suite.
