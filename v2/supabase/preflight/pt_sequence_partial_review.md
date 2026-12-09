# Delvis gjennomført økt i ein rekkjefølgjeplan

Candidate only. Not a migration and not applied to a hosted database. No backfill.

Previously, the existing save RPC linked a real partial result and marked the plan slot closed, so sequence mode could open the next slot. Protect the transition instead of discarding the link: a newly linked result with explicit unfinished evidence (including time cap) is routed to the existing PT review. The log, recorded outcome, authenticated scope and existing idempotent save receipt are preserved. Coach approval remains explicit. Open and date-based plans and historic rows are unchanged; older logs without explicit evidence retain their previous behavior.

The existing browser labels a linked partial as partial and renders the review state without inventing measurements. Slot status remains `completed` for the recorded entry; `flow_requires_approval` is what prevents automatic progression. This version uses coach review, not an additional retry-with-new-result feature.

Local verification only, for example:
```
npm install --prefix /tmp/gg-pt-probe --no-save @electric-sql/pglite@0.3.15
PGLITE_MODULE=/tmp/gg-pt-probe/node_modules/@electric-sql/pglite/dist/index.js node v2/supabase/preflight/pt_sequence_partial_review.mjs
```
The harness creates an in-memory database with synthetic users and fixtures covering the checked-in linking RPC, the guard, repeat receipt, completed result, old unclassified data, partial, abort, cap and manual PT approval. The lower-level exercise and set writer is a stub; this does not verify hosted roles or the full runtime. Before promotion, compare the current hosted guard read-only with the base definition, rehearse the real writer/roles in a disposable clone, and confirm rollback and production authorization. No application deploy alone resolves the backend rule.
