# LocalRider — Agent Instructions

## MANDATORY FIRST READ FOR AI / CODE AGENTS

Before modifying product behavior, Rider lifecycle, verification, availability, pairing, dispatch, delivery state, permissions, architecture, or business rules, read every relevant file in [`app master know logic/`](app%20master%20know%20logic/). These files are the persistent product memory and source of truth. Also read [RIDER_AUTHORITY.md](RIDER_AUTHORITY.md) and inspect the current implementation.

If chat memory conflicts with the master documents, surface the conflict. If legacy implementation conflicts with approved master logic, do not silently redefine the product from code. Keep phase boundaries and authority fail-closed. Documentation-only work must not apply historical SQL or change Rider behavior.
