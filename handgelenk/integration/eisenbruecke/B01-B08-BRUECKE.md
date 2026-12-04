# GARMIN BRÜCKE B01–B08 — pilot continuation
Based on feature/handgelenk-uhrwerk, not the older main snapshot.
## Research
Garmin Personal API: https://developer.garmin.com/gc-developer-program/personal/personal-faq/
Self-generated key expires in 30/90/180/365 days; exchange for access token valid at most 24 hours. Keep keys local/server-side; not in GitHub Pages. Official API access is for the individual's data. No documented in-place strength-set write identified.
Existing unofficial Node transport is a pilot only; use E03-E06-PILOT.md for the account/consent gates. Do not assume OAuth access tokens for Personal API can authorize unofficial endpoints.
## B07/B08
POST http://127.0.0.1:47839/v1/preflight with existing origin and X-GG-Bridge process code, body {"jobs":[...]} (1–8 own enrichment jobs).
Returns read-only status rows, no approval fingerprint or raw exercise payload. Uses existing E03-E06 matching and verification, has no write transport or journal reservation. Errors are isolated per job. Duplicate log IDs are blocked, and different owners are skipped.
A frontend can explicitly scan completed jobs and show the returned Nynorsk statuses; no frontend wiring or scheduler in this change. No automatic write; explicit approval still uses /v1/enrich.
## Release gates
B01 actual local sign-in, terms and consent; B02 real clock activity identity; B03 verified catalogue match; B04 actual set measurements including kg; B05 one explicitly approved real write and original data preservation; B06 readback/reconciliation plus physical Connect muscle map and statistics; B07 frontend polling and subsequent approved automation policy; B08 frontend rendering and device testing. Existing native FIT export remains unchanged. Never turn on write automation before a successful account pilot. No secrets or account data in repository.
## Tests
node --test handgelenk/integration/eisenbruecke/preflight.test.mjs
node --test handgelenk/integration/eisenbruecke-sync.test.mjs
CI branch trigger added. Tests must be checked before merging; no live Garmin test is claimed.
