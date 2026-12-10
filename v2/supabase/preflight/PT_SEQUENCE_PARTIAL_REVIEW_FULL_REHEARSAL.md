# PT sequence partial-review rehearsal (disposable DB)
Candidate: 2633e6fce17e956113135ad026078856504b60fc. Node 24.22.3 and pinned
`@electric-sql/pglite@0.3.15`. Install the package in a disposable directory;
set `PGLITE_MODULE` to that installation's absolute dist/index.js and
`GG_SUPABASE_ROOT` to the candidate checkout's absolute v2/supabase path;
then run `node pt_sequence_partial_review_full_rehearsal.mjs`. No credentials, project URL, or server used.

Starts an in-memory PostgreSQL instance, bootstraps only substitute local Auth
roles and JWT helpers, loads the project's unmodified schema-only fixture and
all 178 unmodified migrations. The actual PT plan creator, member linkage RPC,
workout writer and child tables, member/coach role grants and policies, coach
assignment helper, progression trigger, coach approval write and archival RPC
all come from the replay. No permissive table grants were injected in the shim.
Member saves, retries and reads and the assigned non-admin coach approval run
in separately committed transactions.

Covers the unpatched 16 s baseline, partial / aborted / capped attempts held in
review, success after explicit coach approval, full / legacy / open unaffected,
one original idempotent save receipt with exact result and 6 reps × 25 kg, and a
local restore of the exact starting function DDL without changing historical
workout results. Rollback restores future behavior, not old review flags.

Limits: tested repo-derived schema and synthetic identities only, not hosted
schema reconciliation, Supabase Auth or the Data API, browser-to-database
integration, real user data, or production rollout. This is evidence, not a
migration or publishing action.
