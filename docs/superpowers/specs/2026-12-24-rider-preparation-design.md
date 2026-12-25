# LocalRider preparation — approved design
Prepare the existing rider app, not a replacement. Keep pickup-only production, both live APIs and Supabase unchanged, and delivery off. Cost R0. Original amber/dark brand and recognizable navigation stay.
- The alternative of rebuilding the app would introduce unnecessary integration and maintenance risk; the alternative of immediately activating delivery would expose unfinished authority and device flows. Refine and rehearse the existing app instead.
- Security: authenticated rider/merchant/API ownership; no client-created earnings, fake completion, public chat, replayed location, or unverified notification setup. Park features without authoritative endpoints with honest explanations.
- UX: readable mobile controls, consistent spacing, clear confirmation and errors, no meaningless duplicate actions, optional onboarding information.
- Efficiency: bounded foreground reads, one foreground GPS watcher, no legacy direct writes, no background polling for idle views. Reconcile on return. No claims of battery savings without measurement.
- Database: review existing canonical migrations and store any necessary new SQL as dormant, preflight-guarded files with rollback and sequencing. Never apply to hosted databases.
- Verification: exact source, unit/build/browser evidence, fictional isolated journey and one Cloudflare rehearsal. No production deployment or merge until separate approval. Walking is a future vehicle option after canonical schema/API compatibility, not a client-only enum change.
