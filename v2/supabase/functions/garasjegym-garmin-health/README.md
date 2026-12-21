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
