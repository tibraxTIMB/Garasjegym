# HANDGELENK KLARWERK — H01–H10 candidate

Scope: stacked on #214. This branch does not release the website, alter production Supabase, change signer identity, or install apps on physical watches.

| Package | Candidate change | Acceptance still required |
|---|---|---|
| H01 Sync | Explicit fetch, send, auth and Garmin operation feedback. Manual send drains only locally acknowledged owner-matching entries; ambiguity stops the queue. | Lost network, old device binding, expired token, duplicate retry, malformed receipt, multiple pending results on real watches. |
| H02 Design | Connection targets share normalized round-screen geometry; review result shows confirmed rounds or elapsed-only score. | Real Fenix MIP, Venu AMOLED and Vivoactive 4 font/contrast checks in sunlight and indoors; no clipping. |
| H03 Controls | Direct fetch/send and explicit retry after recording; matching hit boxes; no competing firmware lock. | Tap vs physical START/BACK/LAP, press-and-hold, swipes, use with sweaty fingers; no accidental result. |
| H04 Formats | Existing exact individual AMRAP, EMOM, Tabata, Intervall, For Time/Chipper and Strength; candidate adds individual Row Intervals, explicit rotating station circuit and timed preparation. | Verify actual serialized plans, interval phases, early stop, all supported variants. Couplet/Triplet, Ladder, Death By, Complex, Superset, mixed AMRAP and partner semantics not yet implemented end-to-end. |
| H05 Results | No repeated prior max-reps assumption. Metric-only timed slots log splits and elapsed time, not invented reps; review excludes non-rep rows and restricts max-rep entries to one confirmed set. | Direct actual distance/calorie/height entry, correction after part boundary, complex and partner results, review/save/retry on devices. |
| H06 Data | Separate elapsed interval count from measured exercise sets; correct work-slot progress in rest phase; actual For Time round summary. | Validate native pulse/kcal availability, missing readings, page selection and readability on each model. |
| H07 Training tools | Timed preparation countdown; clear Mellomtid action for metric-only row/station. | Program transitions, warm-up with no extra interaction, complete multi-movement and matrix sessions. |
| H08 Garmin | Distinguish FIT save and GG acknowledgement; invalid native launch receipt retains its pending record and gives explicit status. | Physical Connect import and native SET rows/exercise mapping/muscle map; no claim of verified native strength table. |
| H09 Battery | Manual connection screen avoids auto polling; result retry grows 30–300 seconds after failure. | Measure actual idle, reconnect and active recording battery use on all models. |
| H10 QA | Isolated compiler/bridge, source-render and touch tests; SDK build of Fenix 7 Pro, Venu 3S and Vivoactive 4. Test USB artefacts only after test/build success. | Simulator Run No Evil execution, physical acceptance, stable signer verification, production endpoint compatibility and release order. |

## Important result semantics
- A time-based station/rowing timer can finish without a verified machine-performance score. The elapsed time is retained; the GG aggregate remains incomplete when performance cannot be verified. Never synthesize distance, calories, reps or weight.
- A prescribed max-reps set always needs actual reps, and batch entry cannot repeat unknown max-rep performance.
- A successful local Garmin FIT recording is not proof that Garmin Connect displays native SET rows. Developer fields and native workout handoff are separate mechanisms.
- Test binaries use a disposable signer and must not overwrite a watch with unsynced results or replace a stable signer without verifying the installation procedure.

## Official API references
- https://developer.garmin.com/connect-iq/api-docs/Toybox/ActivityRecording/Session.html
- https://developer.garmin.com/connect-iq/api-docs/Toybox/WatchUi/InputDelegate.html
- https://developer.garmin.com/connect-iq/api-docs/Toybox/WatchUi/NumberPicker.html
