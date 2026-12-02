# HANDGELENK H20 — individual device candidate
Supported targets fenix7pro and vivoactive4 (not 4S). No production web or database changes. Private testing only.
## Included
Offline quick timers: AMRAP, count × seconds EMOM, Tabata, intervals, For Time, stopwatch, strength. Native Garmin recording. Touch and key navigation. Explicit strength set capture with a small local list, actual reps, external kg (unknown distinct from zero). LAP opens editor, START confirms; edit/cancel does not count. Max 60 strength sets. Local history 12 records (no silent eviction). Draft checkpoints at start, pause/resume, lap and 30 seconds. Interrupted drafts recovered as interrupted with unknown FIT status; never regenerate Garmin activity automatically. Delete local archive only after explicit confirmation. No network sync implemented.
FIT custom session fields: confirmed set count, reps, known external load volume and bounded human-readable set summary (224 bytes, explicit ellipsis when truncated). Garmin native strength SET rows not supported by public Connect IQ API. Private beta display not verified, FIT fields may not appear in Connect. Full individual set records stay local. No GG identity or catalogue claim for the quick strength list.
## Build
GitHub H20 workflow compiles both real device profiles and exports a disposable multi-device beta. Keep private signing key securely for stable updates; CI ephemeral signatures are not production releases.
## Acceptance gate
Real devices: touch, physical key aliases, timer accuracy, native HR, save/retry, physical exit/reopen, 12-record archive capacity, interrupted draft recovery, strength confirm/cancel and Garmin Connect visible fields. Test no duplicate activities. Compiler/JS tests are not physical acceptance. WOD download, authenticated GG result sync, full GG exercises and compound WOD runtime remain unfinished.

## PULSWERK H20
During native recording, current Garmin activity HR is read once per second. Dedicated HR page accessible via UP/DOWN or swipes, with native average/max, generic profile HR zones (not age-estimated), and bounded 60-s live graph with missing values as gaps. Values are cleared when recording is paused or unavailable. HR summary in local journal. No sensor source assertion, no direct belt pairing, no prestart HR acquisition, no recovery metric yet. Native activity retains original HR. Real-device wrist and paired belt tests required.

## H21 candidate
Watch library / plan runner / queue use a configurable private HTTPS endpoint. No endpoint or credentials are bundled. Transport uses official Communications API via Garmin Connect. One-time code, scoped token, local plan snapshot and attempt identity; no production deployment. P0 integration is a test candidate only: exact wire/runtime behavior, real GG RLS adapter, secure durable store, result reconciliation, PT assignment completion and device acceptance are outstanding. Full complex/side-specific/team WODs explicitly unsupported. The local queue does not delete pending records. Before any release fix/verify archive capacity, interrupted plan handling, screen visibility and source bindings. See integration/H20.md.

## H21 review
Corrects final draft overwrite and archive status, explicit abort, local retention of interrupted progress, selected dose variant and previous result detail pages, program FIT custom summary, native preflight HR and interval rest change, prep and transition vibrations. No deployed GG endpoint, real device acceptance, or native Garmin strength table guarantee.

## H22 — P1/P2
Review workflow for explicit Garmin mapping approvals validated against the installed official FIT profile; no automatic approval. Per-lap developer text field for confirmed exercise/reps/load, with explicit non-set markers. Native SET table and private Connect IQ display remain unverified; firmware write timing must be tested. GHOST compares locally stored observed AMRAP splits only for identical prescription fingerprint and device identity. Synced local cache may roll over when full; unacknowledged data are never automatically removed. HR zone sample counts are observations, not exact seconds. No live endpoint or background closed-app sync. Individual sessions only.

## H23
See integration/H23.md for P2/P3 scope and acceptance gates.

## H24
See integration/H24.md for P4–P8 and release gates.

## H26
See integration/GLANCE.md.

## H27
See integration/H27.md.
