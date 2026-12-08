# NATIVWERK — native player feasibility gate (2026-12-08)
No production architecture change. Baseline 712d6959746c5d091540bcbce4b12cdf4008c650. Existing synthetic NW BENCH PILOT (3 x 5, 20/22.5/25 kg, 60 s rests) and existing native-download/receipt/import implementation are reused; no second consumer training engine.

| Question | Official contract | Current evidence / decision |
|---|---|---|
| Structured FIT Workout | FIT FileId + Workout + WorkoutStep; supported sport/subsport and native exercise mapping required | Existing encoder and exact catalogue, host tests. Planned steps are not activity evidence. Independent FIT decode and physical playback still required. |
| PersistedContent | FIT response type in Communications.makeWebRequest; Workout object since 2.2 | Existing pilot checks HTTP result, Iterator, Workout and expected name. Empty or unsupported response fails closed. |
| Native player | Workout.toIntent + System.exitTo, user chooses native activity; watch-app/widget only | Existing explicit download then launch; not automatic. Simulator can show intent, not native player. |
| Native strength sets | Native recording may produce FIT SET messages | Inspect original activity FIT and Garmin Connect on each actual model. No claim that native sets or muscle maps are verified. |
| ActivityRecording / FitContributor | Session FIT recording and developer fields | Keep current custom timer; no documented arbitrary standard SET authoring via developer fields. |
| Data Field | setWorkout(PersistedContent.Workout or WorkoutStepInfo array), ActivityControl permission, API 5.2.0, Fenix 7 Pro/Venu 3S listed, Vivoactive 4 not | Separate research option only; array steps limited to time/distance, persisted sport/subsport must match active activity. Do not overwrite native workout or add app; no Data Field needed for initial pilot. |
| Return to GG | Native player owns activity, no automatic round-trip guarantee | Existing receipt is launch intent only; matching candidate needs authorized account and review, original FIT, idempotent save. |
| Mobile | Communications is official; native Android Mobile SDK uses Garmin Connect Mobile | Current bridge remains; companion app only if measured benefit. No login or production access for this probe. |

## References (checked 2026-12-08)
https://developer.garmin.com/fit/file-types/workout/
https://developer.garmin.com/fit/cookbook/encoding-workout-files/
https://developer.garmin.com/connect-iq/core-topics/downloading-content/
https://developer.garmin.com/connect-iq/api-docs/Toybox/PersistedContent/Workout.html
https://developer.garmin.com/connect-iq/core-topics/intents/
https://developer.garmin.com/connect-iq/api-docs/Toybox/ActivityRecording/Session.html
https://developer.garmin.com/connect-iq/api-docs/Toybox/WatchUi/DataField.html#setWorkout-instance_function
https://developer.garmin.com/connect-iq/core-topics/mobile-sdk-for-android/
https://developer.garmin.com/connect-iq/core-topics/native-controls/
https://developer.garmin.com/connect-iq/core-topics/unit-testing/

## Isolated test sequence
1. Host: existing FIT encode/decode contracts, native fallback, download, receipt, exact candidate and import tests. Never use real data.
2. Compile existing watch app for fenix7pro, venu3s and vivoactive4 with pinned SDK 9.2.0 and temporary key; no upload or release. Compile test-only Monkey C probes in a temporary copy (not product source). If SDK simulator is usable, run Run No Evil and record results; do not mistake an unavailable simulator for a pass.
3. Simulator manually: idle connection menu, Native: hent test -> ready or clear failure; explicit Native: start test -> Intent Launched event, cancel and verify no activity was asserted. Native player is not simulated.
4. Physical per device: record firmware, import same synthetic workout, choose native strength, verify 3 sets, 5 actual reps (also intentionally modify a set), kg, rests, pulse, Back/cancel, save once. Inspect Connect native exercise/sets and muscle display, original FIT SET category/subtype/repetitions/weight, no duplicate activity. Failed import or unsupported mapping remains HANDGELENK.
5. Account-specific readback only with owner permission; existing receipt-assisted matching and review; verify original activity and member identity before write; repeated import idempotent. No production secrets in test.
6. Compare touch/button experience and battery with current HANDGELENK; use Debugger, Profiler, ERA and FIT playback where available. Approval required to change routing.

## Initial evidence ledger
- Documentation: reviewed.
- Prior N11F isolated host/DB synthetic round-trip: historical evidence only; not physical.
- Current isolated host/compiler/native unit checks: see branch Actions, do not infer success before completion.
- Native player, real Garmin Connect, native strength and muscle-map rendering: NOT VERIFIED on all three models.
- Data Field setWorkout runtime: NOT RUN, no architecture change.
- Production / distribution: NOT REQUESTED, not performed.

## MUSKELWERK Native revision — 2026-12-08
- Readable-first candidate c8b9dd6bf42d83d8bf59c2d9d05b3b2a83c7f764: host regressions, all three model compiles and unit-test compiles passed in Actions run 48035573714. Simulator/native execution and physical acceptance remain unverified.
- Native strength option now rejects unsupported structure and dose on the watch before downloading; exact Garmin exercise mapping and authorization still enforced by server. Single individual strength part, explicit reps and kg, no guessed timed/erg/round or partner semantics. With explicit 60 s rest, at most 20 active sets within the existing 40-step limit. Garmin documents a 453.5 kg workout load limit. Original GG start remains available. Download readiness/fallback shown in existing workout preview; no new menu or engine. The native player is optional until all gates pass.
- Original FIT import requires valid CRC and one Activity FileId, actual active SET messages, matching categories/subtypes, verified identity, and explicit review. Unsupported or missing original FIT fails closed. Existing scanner accepts a bounded subset of FIT encodings; cannot assume all real device FIT files decode. No synthetic replacement of unavailable SET fields; no automatic import.
- Garmin explicitly says native muscle-map rendering depends on exercises and nonzero repetitions: https://support.garmin.com/en-NZ/?faq=LcYGZd4EOZ9PkTY5YRvin5 and https://support.garmin.com/en-US/?faq=xEPSpxE3j27gpEsiq8K9o8 . Workout weight limits: https://support.garmin.com/en-GB/?faq=wZ52AaLbLG2GC1Lxu2l4k7 .
- Personal API is for the account owner's own data, not a shared integration for multiple customers. See https://developer.garmin.com/gc-developer-program/personal/personal-faq/ and https://developer.garmin.com/gc-developer-program/enterprise/activity-api/ . Each account must be independently authorized; do not use a PT or owner key to retrieve other members' activities. For production multi-user import verify applicable Garmin access, terms, consent and cost before implementing. Existing native-download and import remain isolated and disabled by default. Garmin Connect's native synchronization does not itself require a HANDGELENK API credential.
- New tests verify native offer constraints, Garmin workout weight limit, corrupt/unavailable FIT rejection and visible readiness on existing preview. Initial renderer test failed due to replacement of a VM-array fixture with an ordinary JS array; corrected to mutate the VM fixture. Current candidate CI required before approval.
- Acceptance: actual native Garmin Connect muscle map on each supported watch with named exercises and positive reps, edited actual reps/loads, skipped sets and canceled launch; then owner-scoped round trip without duplicate activity. Any unsupported or partial result must remain clearly marked for review; no claims of full integration until proven. No deployment, extra costs, credentials, or production changes.
