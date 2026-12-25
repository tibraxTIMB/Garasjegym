# ORDNUNGSWERK verification — 2026-12-01

- Production release order commit 44bdcce0173bb17b68eb6abf9ffe1d64804df218; Actions 46631889920: gate passed, browser audit in progress at capture. Not declared live.
- Rollback reference archive/live-20261129-ab69902 retains prior confirmed deployment source. This is not a DB backup.
- Isolated audit Actions 46632638629: synthetic PostgreSQL fixture dump/restore and role-rehearsal passed. Actual production backup/restore remains unverified.
- Redacted Git history scanner: 5,529 reachable blobs, zero oversize skips; one remote database-password-pattern candidate. No other configured pattern matches. Job intentionally failed on candidate; no credential, filename or blob hash printed. Owner must classify candidate on a trusted local checkout and rotate a confirmed credential. Do not infer compromise or claim history is clean.
- Supabase live static RPC contract: six of six checks passed; full negative runtime behavior across all 29 functions not yet established.
- github-ruleset-candidate.json: only block force-push and deletion of production/rollback refs. Candidate not applied. Repository owner needs to import/activate via Settings > Rules > Rulesets; verify exact Unicode branch match. This does not require PR-only updates or change existing explicit release-order path. Add stronger checks after a dedicated compatibility plan.
- Supabase project rename not applied; no management tool exposed for renaming. Keep project ref unchanged.
- Free plan: leaked password protection not included. No paid feature enabled.
- No DB schema/data changes, branch deletions, history rewrites, or cross-project changes.
