# PRÜFWERK — HANDGELENK Quality Laboratory
Permanent concept and acceptance contract, 2026-12-08. Scope: HANDGELENK only. Internal QA, no customer-facing screens or settings, no new product, no new paid services, no deployment or distribution without owner approval. Supplements NATIVE-EXCELLENCE-DIRECTIVE.md and MASTER-DEVELOPMENT-DIRECTIVE.md. Baseline: 0c332932735259ed83202031d4734a9f0ae4f927; Actions 48037250254 passed host tests and production-source and native-test binary compilation for fenix7pro, venu3s, vivoactive4. Native tests not yet executed. Simulator, real device and Garmin Connect acceptance remain open.

## Mission
One clear training journey, large readable native typography, calm high contrast, semantic buttons and touch, minimal choices, useful guidance in context. Never count prescribed or skipped work as performed. One recording and idempotent result; no loss of saved data. Native Garmin APIs and native UX first, own engine only where needed. No extra admin for customer.

## Workstreams (internal labels, not separate engines)
KODEWERK: source, host and Run No Evil tests.
SIMWERK: official simulator and model-specific visual/interaction checks.
FEHLERWERK: debugger, exception evidence and recovery.
EFFIZIENZWERK: profiling, memory, timing and battery.
SICHTWERK: accessibility, typography, interaction and design.
DATENWERK: official FIT decoder, playback, Monkey Graph and sensors.
NATIVWERK: native structured workout and Garmin Connect muscle-map acceptance.
FREIGABEWERK: evidence ledger, release gates and rollback.

## P01–P12 implementation plan
| ID | Work | Acceptance evidence |
|---|---|---|
| P01 | Official simulator runtime on all 3 models, pinned SDK 9.2.0 baseline; evaluate newer SDK separately | Actual HANDGELENK home on each model, correct fonts, logs, source SHA; not a desktop-only screenshot |
| P02 | Run No Evil via compiler --unit-test, connectiq and monkeydo with target + test flag as supported by installed SDK | Actual test output, nonzero expected test count, zero failures, per model; prove deliberately failing test is detected in disposable fixture |
| P03 | Native tests of real shared training logic, not a second mock timer | time boundary, pause/resume, step/round transition, capped For Time, interval/rest, set correction, save and cancellation, supported format contract; deterministic clock input |
| P04 | Debugger: reproduce faults, breakpoints, stack, state, recovery | reproducible case, exact code/SDK/model, fix and regression; no secrets in logs |
| P05 | Profiler: baseline CPU, memory, rendering/update frequency, storage and network requests | repeated fixed scenarios, before/after results; no unreviewed regressions, no memory exhaustion or growing queue; physical battery compared separately |
| P06 | FIT Data Playback through official simulator, synthetic activity FIT with known sensor samples | pulse changes, dropout, reconnect, valid vs unknown metrics; input vs displayed and recorded timestamps |
| P07 | Monkey Graph + official FIT SDK | verify each existing developer field's units, message scope and time series; no claims of Garmin native SET creation from custom fields |
| P08 | Local diagnostics and exception recovery; ERA conditional | sideload-compatible sanitized diagnostic evidence; ERA only if app is eligible for Store/beta reporting and developer authorizes login, no publication to enable it |
| P09 | Real simulator render and physical usability | model-specific screenshots of core journey, native glyphs/no clipping, visible focus, touch/knob/button mapping; unaided customer task |
| P10 | Monkey Motion evaluate, not mandatory runtime feature | no animation unless helpful and measured benefit; no animation on live timer by default; target capability and battery check |
| P11 | Existing NATIVWERK isolated native strength pilot | actual Garmin strength recording, original activity FIT, native exercise names/sets/reps/kg and Connect muscle map on each supported model; authorized per-owner GG readback, no double record |
| P12 | Full regression + release readiness | signed evidence matrix, approved release and signer, recoverable local journal, reproducible build, explicit owner authorization; no automatic release |

## P01/P02 technical plan and existing blocker
Reuse integration/visual-capture.sh and handgelenk-visual.yml research. Previous Linux simulator required WebKitGTK 4.0; Ubuntu 22.04 isolated candidate is preferred to modifying production build. Official SDK Manager device profiles and simulator fonts are required. Never substitute system fonts or redistribute Garmin assets. Check executable and ldd, start simulator under Xvfb/DBus, verify process/port AND actual app load. Use timeout and cleanup; never count a timed-out or empty run as success. Keep one simulator per isolated model job. Compile test-only source in temp project; keep test code and temporary signing keys out of product artifact. Record output from Run No Evil and independently assert test count/failure count. Capture screenshots with synthetic data. If missing Garmin fonts/runtime block hosted runner, record BLOCKED and use an authorized local SDK workstation later; do not bypass gate or claim real simulation. No request that owner install anything on work PC.

## Test matrix
All supported models: fenix7pro MIP buttons-first, venu3s AMOLED touch-first, vivoactive4 legacy MIP/touch. Test actual model capability and firmware. Current SDK 9.2.0, min API 3.2.0; use pinned model profiles. Avoid raising min API silently.
Core journeys for all models:
- open today/assigned/cached workout; stale cache and no plan distinguishable; offline available plan; disconnected phone vs verified GG.
- AMRAP, EMOM (including non-60-second), interval, Tabata, For Time, stopwatch, strength and supported composite/warmup transitions. Check explicit support for partner, chipper, station and complex plans rather than silently substituting another format.
- readiness, start once, timer monotonic (incl wrap/interrupt), work/rest, pause/resume, next, partial finish, correct reps/load, save once, cancel discard, recovery after close/reboot where supported.
- incoming/outgoing messages, invalid response, delay, disconnect/reconnect, revocation, changed plan, duplicate ack, interrupted write, out-of-space, queue capacity and upgrade. No data loss, false confirmation or cross-owner write.
- native pilot only when idle/compatible: download, valid FIT, explicit intent, cancel, failure fallback, actual Garmin workout, confirm one native activity; never start parallel HANDGELENK recording.
- actual strength vs planned: normal 3x5, changed reps/load, skipped set, early stop, unsupported mapping, missing SET, corrupted FIT, renamed/multiple candidates, duplicate import, wrong account. Mark incomplete or review, not completed by inference.

## Accessibility acceptance (SICHTWERK)
Core screens: home, assigned preview, timer, current/next exercise, rest, pause, results, save, recovery/connection. Keep one primary action; maximum three immediate actions on core screen unless format needs more, explicit back, no hidden mandatory gesture, no destructive default. Aim <=3 explicit selections from available daily workout on home to active training (Garmin OS confirmation counted separately); one explicit save after review. Native largest text that fits; never clip time/dose/action or abbreviate essential digits. Exercise names may wrap or use explicit detail page; no unexplained abbreviations. Use text and shape as well as color, high contrast, shared rendered and hit geometry. Check measured fonts on device and actual MIP/AMOLED readability; large controls and button alternatives. Test high pulse, sweat, low light and daylight. Unaided task test with a willing novice and a user with reduced vision where available; observe, do not coach; no user medical data in evidence. Record completion, mistaken actions, help requests, and fix blockers. No claim that simulator establishes accessibility.

## Performance and diagnostic budget
Establish measured baseline first, no invented universal device thresholds. Proposed review thresholds: no increase >10% in repeatable hot-path time or peak memory without documented reason, no unbounded growth after 20 repeated core journeys; compare at least 3 identical runs and document variability. Record relative peak vs per-model memory budget, target >=20% headroom where feasible, justify exceptions. No continuous redraw at idle, no unnecessary high-rate network polling, no needless animation. Measure timer error against monotonic reference, proposed <=1 s displayed drift after 30 minutes (allow display rounding), no missed or double transitions. Test physical 30-minute representative workout and idle/offline, compare battery against prior build with matched display/firmware conditions; no numeric battery claim without measurements.
Debugger/Profiler are interactive tools where supported; CI may use deterministic host tests and capture output but cannot claim interactive investigation occurred. ERA Store/beta reporting is conditional, not a private USB dependency. Use sanitized logs and SDK symbol/source version; do not log tokens, account IDs, actual exercise/health data or share Garmin files without consent.

## FIT / Garmin acceptance
Distinguish (1) planned FIT Workout, (2) recorded FIT Activity, (3) developer fields, (4) native SET messages, (5) Garmin Connect presentation, (6) authorized GG import. Each is separately tested. Synthetic strength 3x5 with varied planned weights + modified actual values, pulse dropout/recovery activity and interval example. Official decoder checks integrity, type, activity identity, exercise category/subtype, units, actual repetitions, actual weight, timing, and sensor records. Playback simulates sensor inputs; not proof of native strength player or cloud. Monkey Graph validates developer fields, not native muscle map. Never modify an already synced activity to force presentation or fabricate sets. Record screenshot or controlled observation of native Connect muscle map with actual positive reps and named exercise. Native handoff only after physical acceptance; GG import requires explicit authorized account and existing identity/review/idempotency guard. Full multi-user import remains gated by Garmin access and consent. Existing custom formats keep their established engine.

## Evidence and release gate
One report per candidate SHA, toolchain, model/firmware, scenario ID, test kind, status PASS / FAIL / BLOCKED / NOT RUN / NOT APPLICABLE, expected vs observed, log/artifact reference and reviewer. Synthetic evidence only in public repo. Never roll statuses into misleading percentages.
G0 documentation, scope, API compatibility; G1 source/host and security; G2 per-model compiler + actual native tests; G3 simulator and design; G4 FIT and performance; G5 physical workflows incl Garmin Connect and accessibility; G6 explicit release approval, stable signer, no pending unsent data and recovery/rollback check. Any unresolved critical failure blocks distribution. Native muscle-map claim requires G5 evidence, not just FIT decode. A blocked gate may permit clearly labelled internal test work only; no release bypass. Keep baseline working, isolate experimental branch, no production data changes or permanent signing during laboratory work.
Daily development loop when work is actively invoked: select highest-impact unverified gate; review docs; reproduce; smallest change; test; record evidence; repeat. Reuse CI triggers rather than unbounded scheduled builds. No background-work or completion promise. No automatic paid runners or Store upload.

## Sources
- https://developer.garmin.com/connect-iq/core-topics/unit-testing/
- https://developer.garmin.com/connect-iq/reference-guides/visual-studio-code-extension/
- https://developer.garmin.com/connect-iq/core-topics/exception-reporting-tool/
- https://developer.garmin.com/connect-iq/core-topics/profiling/
- https://developer.garmin.com/connect-iq/core-topics/debugging/
- https://developer.garmin.com/connect-iq/reference-guides/monkey-graph-reference/
- https://developer.garmin.com/connect-iq/reference-guides/monkey-motion-reference/
- https://developer.garmin.com/connect-iq/articles/core-topics/Sensors.html
- https://developer.garmin.com/connect-iq/user-experience-guidelines/
- Existing NATIVE-EXCELLENCE-FEASIBILITY.md for model/architecture and native pilot evidence.

## First priority
P01 + P02: resolve official simulator runtime/font prerequisite and run actual native tests. Do not add customer features while lab remains unverified. P03/P09/P11 follow; P04–P08 based on measured risk; P10 only if justified. This document defines the concept, not evidence of implementation.
