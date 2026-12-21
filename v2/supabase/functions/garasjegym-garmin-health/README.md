# GarasjeGym Life & Performance – pilot L01/L02

Isolated read-only pilot. Existing Garmin FIT and watch functions are untouched.

## Configuration (Supabase Edge Function secrets)
- GG_GARMIN_HEALTH_ENABLED=true (explicit opt-in; default disabled)
- GG_GARMIN_PERSONAL_KEY (existing server secret; never paste into chat or source)
- GG_GARMIN_CLOUD_OWNER (existing owner UUID)
- GG_GARMIN_CLOUD_ORIGIN (existing exact GarasjeGym origin)

Deploy this folder as garasjegym-garmin-health with gateway settings compatible with the user's JWT; keep gateway JWT verification enabled; the handler additionally verifies JWT against Supabase Auth and checks the configured single owner. POST ?start=YYYY-MM-DD&end=YYYY-MM-DD with the current authenticated user's bearer token and correct Origin. Maximum 31 calendar days. Returned metrics are allowlisted; no raw Garmin identifier or token returned. No database or browser storage; do not enable the pilot until owner and origin are verified. Partial upstream failure is explicit. No automatic polling yet. Per-instance throttling is not distributed rate limiting.

Garmin official references: https://developer.garmin.com/gc-developer-program/personal/personal-api/ and https://github.com/garmin/connect-personal-api-python/blob/main/src/garmin_personal_api/client.py. Live shape verified using an isolated diagnostic: HRV envelope `hrvSummaries`, nested resting heart rate/stress in `data`, daily sleep array and daily steps endpoint. No raw payload, health values or user-specific coverage was retained. No data is fabricated for unknown fields.

Run `node --test test.mjs` from this directory. Tests use mocked payloads, not live Garmin credentials.

Next: verify owner and origin before enabling the separate health flag, test the normal signed-in owner flow, then consider owner-only persistence with RLS and explicit consent, deletion control and no PT sharing by default. Recovery advice helper is intentionally conservative, not a diagnosis or tissue recovery measurement. The existing training UI and workout logs are not modified.

## R05: Activity metadata
The reader performs one additional bounded GET request per explicitly requested health refresh: `/activitylist-service/activities/search/activities?start=0&limit=50&startDate=…&endDate=…`. The server removes duplicate activity IDs and discards conflicting repeats, returning only local calendar date, an allowlisted activity category, recorded seconds, distance in metres and average heart rate where valid. No raw ID, name, start time, precise location, route, profile identifier or raw response is returned or stored. Full/ambiguous/unrecognised pages are explicitly partial; no further paging or polling. Other health sources remain independent. Endpoint availability previously verified with a temporary read-only diagnostic; the new projection is tested with synthetic contract fixtures, not yet a live authenticated owner session.
Official activity endpoint and client: https://developer.garmin.com/gc-developer-program/personal/swagger-docs/ and https://github.com/garmin/connect-personal-api-python.
Deploy the entire folder, including new activity-reader.mjs; do not change owner/origin/flag or JWT settings. No new data persistence or per-activity requests.
