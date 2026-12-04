# EISENBRÜCKE E03–E06 — controlled in-place pilot

## Scope

The development branch contains a real local transport, native recording identity, job compiler, matching, explicit set correspondence, in-place Garmin exerciseSets update, sensor/time readback, and a durable local journal. It is **not** a production deployment or a successful write to a real Garmin account.

Garmin's public Activity API is read-oriented: https://developer.garmin.com/gc-developer-program/enterprise/activity-api/. The candidate uses the unofficial Node client garminconnect-js 0.13.0, source reviewed at https://github.com/DynamicsNinja/garminconnect-js/tree/832a3b30a6fcc68b4ca6ee47a19826f47e1ca8eb. Its exercise-set PUT replaces all sets, not a merge. The client exercise catalogue is checked at runtime; FIT enums are not assumed to be accepted Connect names.

## Local pilot (Windows / existing PC)

From this directory in a local repository checkout, install the exact version, with scripts disabled, only after reviewing it:

    npm install --ignore-scripts --no-audit --no-fund --save-exact garminconnect-js@0.13.0
    node start-local.mjs --login

The first run authenticates locally, including MFA when requested. Garmin credentials and token files never travel through the GG website, repository, or Supabase. Keep the token directory and ledger private; local token files are sensitive and are not encrypted by this pilot. The client has undocumented authentication dependencies described in its own README. Do not put passwords, tokens or the bridge code into GitHub or chat.

The process binds to 127.0.0.1:47839 only. It asks for the GG user ID shown in the pilot panel and confirms a persistent Garmin-profile/GG-owner binding. The random code is valid only for that process. Open the development web panel, load the own workout export, select the activity and supply the code. Browser local network access must be allowed for this origin, if supported. No activity file is copied or imported.

Default: read-only. For an approved live test **only**, restart with `node start-local.mjs --pilot-write`, confirm the warning, then explicitly approve one reviewed existing-activity proposal in the GG panel. The Garmin upload-consent setting must permit writes. No automatic retry on a failed or uncertain PUT. Do not edit the Garmin activity concurrently or use a second PC for the same account during a pilot.

## Gates

- E03 matches a unique existing GG-named activity on start epoch and native timer duration; no "closest" matching. New watch payloads carry start identity after native save. Legacy logs require athlete-confirmed exact start and timer duration. Generic training is not converted silently to strength.
- E04 reuses real native set times only with explicit one-to-one correspondence. Empty set lists require independently known, explicitly confirmed chronological start offsets and durations; a partial mismatch is blocked. No synthetic set times, exercise guesses, deletion, new activity creation or FIT upload. Actual logged sets remain unchanged in GG.
- E05 validates the accepted Garmin category/name, saved set data, preserved rest timing, activity ID, name, type, duration, HR summaries, calories and returned HR time series. A 2xx response is insufficient. The returned series may be sampled; physical Garmin Connect muscle map, full raw FIT and aggregate strength statistics still need account testing. Unknown weight is not assumed zero.
- E06 reserves the GG log and Garmin activity together in a local durable journal, backs up the native payload before writing, verifies by readback and reconciles uncertain outcomes read-only. It blocks changed source results and conflicting links. This is a single-PC ledger; it is not a distributed transaction and Garmin provides no documented compare-and-swap. It does not run unattended or silently replace existing data.

## Remaining release gates

E02 RLS migration and new web UI, E03 clock build/server payload, browser-to-loopback compatibility and actual Garmin-account sign-in are not activated in production by this branch. Test a single real strength activity first, check muscle map and stats in Garmin Connect, and only then decide how to automate matching and writing. Mixed WODs currently recorded as generic training and sessions without actual set timing may be blocked. No production exercise catalogue, WOD or history is mutated.

Synthetic integration suite: `node --test handgelenk/integration/eisenbruecke-sync.test.mjs` from repository root.
