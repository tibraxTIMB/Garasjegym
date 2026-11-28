# FREIWERK TOTALREFORM — binding build contract

Baseline: d03765e342a94795a197691f7cf725429fe3fc31 (production branch HEAD, not proof of currently deployed artifact).
No production release or database write is authorised by this candidate.
Scope is every UI, role, entry point, state, control, stylesheet, integration and runtime module.
The register covers source paths, not the number of screens; one file can render many surfaces.
A registered file is not a reviewed file. Review routes, branches, modals and states by risk and actual user journeys; do not repeat equivalent controls just to increase file counts.
Retained legacy entrypoints and lab/demo screens require verified use/disposition, never silent exclusion.

## Orders
01 shared visual tokens and source inventory; 02 choices and switches; 03 numeric/text input;
04 date/time/duration; 05 information, gestures, confirmation and action;
06 library/card; 07 builder; 08 session composer and training plan; 09 timer/Samspel/Synchron;
10 results/anatomy/history/PR; 11 PT/appointments/calendar/replay; 12 all remaining surfaces and final acceptance.
All modules must meet the same standard. Keep legacy controls accessible until replacements are verified.

## Production invariants
Preserve member IDs, permissions, WODs, historical results, PR, assignments, programmes and current sessions.
Never infer individual work from team totals. Timer authority, offline recovery, and valid format semantics are unchanged by styling.
No global hide of warnings or essential actions. No hidden-only gesture. Never split an ordinary word to fit a compact control.
Support mobile 320/360/390/430, tablet 768/1024, desktop 1440; portrait/landscape, keyboard and touch, member/staff/admin,
long names, empty/loading/error, zoom, fullscreen, active session, network loss and safe recovery. Use isolated test data only.
Visual profile is reversible within the candidate with ?design=classic; this is not a production rollback mechanism.

## Integration
Open work at baseline: #18, #19, #31, #32, #33, #34. They overlap on Training, WodBuilder, App, WodCard, WodLibrary,
SynchronPreparation and other modules. Do not blindly cherry-pick or replace. Review the diffs and reconcile after acceptance.
Do not edit production-release.json or existing release automation. The FREIWERK candidate is separate.

## Audit evidence
Run `node scripts/freiwerk-audit.mjs --json` from v2 to enumerate current source and static controls.
Run `node scripts/freiwerk-audit.mjs --candidate` for scoped isolated candidate acceptance and `--release` for the separate fail-closed release gate. Both require the exact tested tree (except the three audit-only files), complete scoped risk-group evidence and no isolated blockers. Release also requires all explicit release blockers to be resolved. Run from a full Git checkout containing the tested commit. `--full-audit` retains the original exhaustive per-file gate; individual approval still requires exact SHA256 and all mandatory checks. Group evidence is not individual approval.
New files are automatically flagged unregistered; deleted files require reconciliation.
This is a separate total-reform release gate, not a claim that ordinary npm test already runs the full audit.
No approval is fabricated. The first candidate introduces shared appearance and register only.

## Integration slice 02–05
Imported PR #34 candidate changes after exact path-level conflict check against baseline. Extended shared weight-step controls to builder and FLOW, same-field navigation in builder, preset durations and guarded sheet gesture. All remain registered, not approved. PR #31/#32/#33 and older PRs still require reconciliation. Native date/time inputs retain semantic accessibility; full date/time, info and confirmation coverage remains pending.

## FW06–07 integration slice
Imported PR #33 by exact non-overlapping path comparison. WOD detail exposes Train now/Plan with role and launch-context guards; existing direct assignment and class launch stay on their existing paths. Guard WOD-card swipe around interactive controls; use shared date/time and confirmation in library entry; convert selected short builder menus to direct choices. Library grid and form controls restyled. Full builder migration and actual two-device Synchron/calendar validation remain pending; no approval recorded.

## FW08 slice
Session queue uses real execution builder for preflight, shows selected WOD exercise details and ordered list, keeps the original ephemeral execution snapshot and rejects unsupported combinations before start. Landscape splits queue and catalogue. PT appointment date/time fields use shared semantic component; WodPicker has filter count/reset. Saved multi-WOD scheduling and calendar-to-Synchron launch are not completed by this slice. Device testing and audit approval remain pending.

## FW09 slice
Integrated PR #31 after exact path comparison. Reconciled Training DNA switches and SynchronPreparation's preselected WOD prop from #33. Local shared Chipper progress, next movement and explicit completion are separate from server-authoritative Synchron. Synchron has clear leader/member identity, connection status, progression and explicit actual-result confirmation. Shared choice controls replace short preparation menus; no change to transport authority. Responsive audit workflow and Chipper test from #31 are included, not executed/verified here. Full timer format/device and live two-device tests remain open. No production writes or approval.

## FW10 slice
Integrated CLEAN UI #32 after conflict check. PT summary uses validated stored shared totals instead of empty participant rows; absent totals stay unknown. Synchron results classified as team, not individual. Historical team exercise profile uses available stored movements, explicitly planned/descriptive, never feeds PR or muscle history. Compact anatomy, result and PR surfaces, shared feedback confirmation and date field. Test fixture represents hypothetical two-goal 24:47, not the actual user's log. Full result, PR and device regression tests pending.

## FW11 slice
PT review can replay a currently published source WOD with the same client or create a new appointment. No reuse of completed assignment IDs or past scores. Replay uses current library version, not immutable historical prescription. PT calendar forwards exact appointment ID to PT list. Eligible single published Chipper appointments expose preselected Synchron preparation. This does not attach the Synchron session/log to the appointment, automatically complete the appointment, or support multi-WOD Synchron. Office mode remains guarded. Device and persistence tests pending.

CI run 46148357651 failed at the existing PT feedback confirmation copy assertion. Restored the expected customer-visibility wording without weakening the assertion; retest required.

## FW12 first pass
Inspected remaining operational/member modules and added shared styles and selected date/time and short-choice controls, including Booking, CalendarAdmin, Challenges, Exportwerk, Infotainment, CoffeeBar and Lastmeister. Admin and other safety confirmations unchanged. Source scan now binds approval to SHA-256 of reviewed content so changed files cannot retain stale approval. Candidate branch triggers existing isolated responsive browser audit, plus WOD, shared Chipper and session composer journeys; no deployment. Existing FLOW keypad test updated to verify actual shared matrix and host wiring after prior CI failure 46148566519. Still not a complete route/state/device review. No approvals recorded.

## QUALITÄT 01 — keypad and queue review
Latest automated check 46148737734 stopped at a static JSX assertion: the regex excluded the > in an arrow callback. Assert the actual next-handler contract and shared matrix label instead. FLOW previous/same controls are disabled when there is no target; displayed value follows the controlled input instead of stale local output. Compact dose hardware down navigation added; nested duplicate keyboard group labels removed. Session queue retains missing/archived WOD placeholders, permits removal and preserves index ordering. Runtime/browser validation still required. No file marked approved.

## QUALITÄT 02 — choice sheets and browser contract
CI 46148858113 failed on the previous SessionComposer direct call assertion; the test now follows queue preflight and checks the actual builder invocation and launch. Browser audit 46148852872 reported fourteen failures across seven viewports, all in two changed selectors: ambiguous Filter label and former PT assignment type select. Tests now exercise the actual filter toggle and pressed state of direct choices, preserving save/move checks. Both selection sheet hosts guard disabled choices and focus; native touch enhancement rejects large pointer displacement and nonprimary pointers. Direct choice text no longer uses anywhere wrapping. Full retest required; no approval recorded.

## QUALITÄT 03 — WOD and session builder follow-up
CI 46149412457 stopped at two source assertions for the select sheet. Corrected a real automatic-semicolon-insertion bug in the focus callback (explicit if/else) and retained the disabled-select guard in tests. Responsive audit 46149408012 advanced to the dedicated compact WOD browser test, which stopped on the renamed keypad panel. Updated the test to scope numeric buttons to the matrix, and the close action to its containing panel, retaining duplicate-exercise, independent-level and saved-schema checks. WOD card swipes track the original touch; duration dial tracks primary pointer and clears capture state. Further source and real-device review required, no approvals recorded.

## QUALITÄT 04 — coordinated design integration, 2026-11-28
FREIWERK is the common visual and interaction contract, not a separate product or optional final polish. The current register has 298 paths, all registered, none approved. New/changed surfaces from BEWEGUNGSWERK (#36) and STUFENWERK (#37) must be included and reviewed before total-reform approval. Do not create a second design language for exercise marks or skill practice.
- #31, #32 and #33 passed ordinary CI independently and their changes have been imported in FW06–11; #34 is imported with follow-up reconciliation (its own old branch CI failed on the former keypad label assertion). This does not imply integrated acceptance.
- #18 and #19 are older conflicting candidates; verify each distinct requirement against the integrated code and retain only missing behavior. Never blindly merge or close as complete.
- #36 passed CI at 02ff3f5e401ecd3fb48c217365da5d9c553c50ca. Reconcile Training, WodBuilder, WodCard and WorkoutDetail manually; reuse exercise marks with the FREIWERK tokens. Current production catalogue coverage must be checked again read-only; per-variant visual review remains required.
- #37 is not releasable. Reconcile App, PTStudio, SessionComposer, Training, WorkoutDetail, session-composer.css and shared package test entries with #36. Skill practice is an optional non-scoring session part; coach-assessed mastery is distinct. No production DB migration or fake assessment before the isolated security rehearsal and owner approval. The customer-step handoff is currently local to the coach's own log, not a synchronized customer workout.
- CI 46151480542 failed on the existing no-preset-buttons time dial contract. Removed redundant duration preset row in the candidate, retaining the optional compact dial, keyboard interaction and numeric adjustment. Retest without weakening the existing assertion.
- UI acceptance requires one consistent semantic vocabulary for actions, warnings, selection, information, numeric input, time and gestures, visible alternatives to gestures, no dead controls, no misleading progress, no visual bulk at the expense of usable viewport. Exercise pictograms are motion/equipment cues, not arbitrary decoration. Only explicit PT approval changes mastery.
- Keep every source WOD, log owner, permission, timer authority, draft, existing benchmark and historical result intact. Require integrated test evidence, isolated browser/device checks, audit register reconciliation and release gate before production; the register must not be marked approved from a CI success alone.

## QUALITÄT 05 — first unified motion and skill integration
The exact independent heads of #35, #36 and #37 passed ordinary CI (46158745061, 46154923142, 46158683323 respectively). These results do not certify a combined tree.
Imported #36's six independent files/edits and reconciled all replacement groups in Training, WodBuilder, WodCard and WorkoutDetail against the current FREIWERK sources using exact unchanged anchors; preserved the already integrated Chipper and compact UI changes. Registered motion regression in test:mobile-builder-ui. Equipment colour follows the shared accent; motion marks are transparent and unframed in FREIWERK, with classic fallback. Individual pose/art/equipment accuracy, complete active catalogue reconciliation and rendered touch/device acceptance remain open.
Imported the non-overlapping STUFENWERK data/logic foundation (ptFlowPresets, skillProgressions, sessionComposer), acceptance notes and review-only DB candidate. New skill presets remain excluded from the ordinary training-plan picker. The customer panel, skill composer UI and runtime/history are NOT yet integrated into FREIWERK; no new skill feature is exposed here. Next reconcile the existing preflight-aware composer and runtime with the incoming typed skill parts. Preserve the split landscape workspace, preflight, queue missing-row placeholders and info, and existing Samspel authority. No production migration. Register includes 299 source paths; zero approved. Re-run integrated CI and browser checks.

## QUALITÄT 06 — STUFENWERK handoff and history
Integrated the missing PT customer and member panels, local skill launch with explicit owner confirmation, and non-scored practice history into the existing FREIWERK candidate. Retains integrated Synchron preparation, plan/appointment routes and WOD behaviour. Restores independent STUFENWERK regressions and shared theme. No production migration or release order. Handoff launches the coach's local session, not a customer log; synchronized customer practice, isolated RLS rehearsal, independent review of milestones and browser/device acceptance remain open. No audit approvals claimed.


## QUALITÄT 07 — integrated journeys and independent failure evidence
Ordinary CI 46163028115 succeeded at 537789583f214ab9a7dff6bbfa00305ab09b00f5. This is not browser acceptance. Added a synthetic real WodPicker journey covering duplicate submission, rejected save retaining selection, missing WOD blocking save, removal and successful retry. Expand responsive viewports to include 430, 768, 1024 and 1440 CSS pixels. Run all four isolated browser suites on the reform branch even if one fails, retaining the aggregate failure exit code. This is a candidate-only no-deploy audit change, not a modification to production release automation. All approval entries remain unapproved pending observed evidence. Physical-device, live isolated multi-user Synchron, full route/role review and STUFENWERK database rehearsal remain outstanding.


## QUALITÄT 08 — connected journey acceptance matrix
- WOD/ØKT/timer/results: compact WOD browser contract, session composer including a non-scoring skill part between warmup and Chipper, completed/partial mixed-unit result review. No invented PR or PT mastery; result review tests do not certify actual production persistence.
- PT/plan/calendar/customer: existing responsive PT assignment and move journey and exact member launch context across 320–1440 viewports; role and permissions remain in automated checks. Full appointment-to-live-result link is not implemented.
- Samspel/Synchron: two distinct authenticated synthetic clients over isolated SQLite verify the same revision, active slot and team totals before and after finishing. This is a server test, not physical dual-device acceptance or a live Supabase rehearsal.
- Design/input: real picker duplicate/error/recovery journey and existing keypad, card, builder, choice and calendar browser checks. Screenshot review remains required.
- Network/draft: shared Chipper browser test now disconnects after first goal, pauses offline, reconnects, reloads, verifies the same draft token and elapsed/progress, resumes and completes. No production result write is attempted.
- Mobile/tablet: enable the existing built Tablet Lab isolation and actual timer/plan test for FREIWERK; allow the lab step to execute even if earlier browser suite reports failure. Candidate workflow timeout 30 min. No deployment.
Every new assertion requires observed successful execution before acceptance. All source register approvals remain evidence-gated; full physical device, production-safe persistence, and independent visual review remain open.


## QUALITÄT 09 — observable acceptance and fail-closed assessment
Ordinary CI 46163630711 passed at c127448deee80f9cbdb7aac7261d65159c1661a0. Browser audit was a push-only run; the available PR workflow listing does not expose it. Move only FREIWERK browser execution to a same-repository PR event (exact head checkout, read-only permissions, no persisted credentials). Retain other candidate push triggers. No release workflow is changed. Validate entire returned skill assessment set before displaying any mastery recommendation, and guard session edits during asynchronous launch. Register still has 299 entries, zero approved; no approval is inferred from CI. Physical device and live isolated backend evidence unavailable in this round. No production migration or deployment.


## QUALITÄT 10 — exact audit evidence
PR browser run 46164092523 checked head 6498f022aef00cdef9bf3c469ad331ff565b5bbe. Chromium setup succeeded; source inventory failed, skipping the broad browser suites. Artifact 15271121004 contained the inventory and Tablet Lab screenshots. Inventory reported exactly 300 actual paths, 0 approved, missing v2/src/components/SkillProgress.jsx, no removed paths. Register that exact existing path with empty checks/evidence and state registered; print future inventory mismatches directly. Built Tablet Lab test passed (storage isolation, actual WOD card/timer, actual plan, no remote requests); inspected actual timer screenshot, no visual approval inferred from this single frame. Next rerun broad browser suite. No production changes.


## QUALITÄT 11 — two independent browser devices, Svart Motor
Add a loopback-only test host using the real Synchron dispatcher, gateway, reducer, result review and seal contracts with two synthetic authenticated participants and in-memory persistence. Real SynchronSessionPanel and client adapter run in two independent browser contexts (844×390 PT, 390×844 customer). The test uses an explicit synthetic Svart Motor variant (80 wall balls and 2000 m rowing, 20 min cap), not the user's actual production workout. Test lobby join, PT-only start/advance/finish, work handover, pause/resume, member network loss while PT advances, reconnect, identical team totals, explicit per-member contributions, both approvals, separate sealed log payloads and idempotent save receipt. Capture real screenshots and synthetic report. No production or Supabase contact, no actual production log, no claim of physical device or deployed database/RLS validation. Test results must be observed before acceptance.


## QUALITÄT 13 — preserve unconfirmed Synchron corrections
Inspection found SynchronResultReview closed its editor immediately on dispatch, even if transport failed or a peer changed the revision. Await explicit successful action before closing, lock correction submission, retain the typed amount on failure and require explicit acknowledgement of the updated revision before retrying. The two-context test now also exercises both work roles in the second movement after reconnect. No new feature scope or production mutation. Browser evidence is still required.


## QUALITÄT 15 — verified two-device execution, visual follow-up
Exact head b8a9dca02d521cddc8555bda59199da33988f8ca: job 141045882706 passed, artifact 15272036966. Report confirms revision 19, finished, totals 80 reps and 2000 m, PT 44/1100 and customer 36/900, exactly two separate synthetic logs, repeated PT save duplicate true, no browser errors. Visual inspection of actual 844×390 PT and 390×844 customer images found clipped landscape clock and vertically stacked action area; role/header order and duplicated dose text also need correction. Add scoped live two-column landscape layout, header ordering and remove redundant dose text. Assert entire landscape clock and action region fit the viewport. Fresh screenshots and test pass required. No physical-device or live backend approval, no production release.


## QUALITÄT 16 — verified landscape and stress testing
At 5160ec1e6f15f63534f2c05948b6944e06569e5e, ordinary CI 46166986188 passed and two-device job 141046604250 passed, artifact 15272351405. Actual 844×390 PT screenshot shows clock and action area simultaneously, no duplicate dose; full result/save sequence passed. The new stress test deliberately holds a customer correction while PT changes the revision; confirms the retained amount and explicit acknowledgement before saving. It also delivers PT save to the isolated server while dropping the response, then retries explicitly and asserts the original immutable log ID and no duplicate row. No production storage, physical device or full visual approval inferred. Fresh stress-test execution required.


## QUALITÄT 17 — direct WOD entry journey evidence
The library card's direct local launch and appointment path had unit assertions but no actual browser acceptance of the lost appointment receipt. Add an audit-only scenario for the real WodLibrary component: local launch retains exact WOD ID; unsupported AMRAP Synchron is disabled; future dated PT appointment references the same WOD, inject a lost insert/read receipt, recover the exact existing row with no duplicate. Portrait and landscape screenshots; all remote requests blocked. No production changes. Current Synchron stress run is separate and still needs observed result.


## QUALITÄT 18 — legacy partner/result reconciliation, first pass
5160ec1e6f15f63534f2c05948b6944e06569e5e: complete browser workflow 46166986287 and ordinary CI 46166986188 passed. 15a5f24da7200fa4ffe7cab6c5225bdf3accfdd2: two-context stress job 141047414548 passed. Reviewed the older PR #18 partnerResultFlow helper/test against current synchronSchedule, compactWorkout, doseProfile and Training. Do not import the older helper wholesale: it overlaps the current paired EMOM schedule and permits metadata-only combinations outside the stricter validated Samspel contract. Identified one distinct stale-suggestion risk: requesting a profile with no programmed kg can leave a previous profile's tagged suggestion in place. Clear only tagged suggested kg when no exact load is available, preserve user edits including identical numbers, completed sets and count limits. Add native regression test. PR #18/#19 full diff reconciliation and all-source acceptance remain open. No merge or production change.


## QUALITÄT 19 — paired EMOM and older PR #19 reconciliation
Reviewed PR #19 diff against current code. Canonical Samspel paired EMOM schedule and format validation supersede older metadata-only execution; compact result helpers and emptyFlowSet already integrated. Do not restore its older timer or CSS wholesale. Preserve explicitly completed sets when trimming unconfirmed suggested EMOM values after early finish. Add native test and actual browser scenario using existing audit-paired WOD, RX for P1, Foundation for P2, both work the same movement before changing; partial finish must retain separate levels and prefill only completed intervals, no implied result for future movement. Portrait and landscape. Tests must run before approval; no production changes. Full PR #18/#19 release disposition and global visual acceptance remain pending.


## QUALITÄT 21 — visual review of actual browser evidence
Exact head d07b4221a0898a4238636c7caf95484902ca6a6b passed CI 46167880557 and both browser jobs in 46167880546. Audit job 141049384769: 466 snapshots, zero failures, library appointment recovery, paired EMOM and all listed suites passed. Inspected 12 actual 390-wide images from artifact 15272219272: builder, architect overview/Samspel, uncertain library appointment, paired timer/result, home, My Page, member PT, PT workbench, picker, keypad. This is a limited visual inspection, not full approval. Main issue in paired EMOM result: zero-opportunity movements still occupied full edit cards. Replace only empty zero-opportunity rows with compact 'Ikkje nådd' labels; keep any existing values visible for correction. Do not offer plan fill for a merely started interval with no complete interval. Browser test verifies no input for not-reached row and one applicable plan-fill button. Other design findings: Samspel setup uses multiple tall native choices; PT workbench repeats long client names; member home and result keypad need further density/priority review. No approval claimed; no production changes.


## QUALITÄT 22 — direct choices and PT information hierarchy
After inspecting the actual architect Samspel screenshot, replace five participant-count selects and selected short switch/machine/metric choices with existing DnaChoice controls and compact number layout. Preserve the exact existing setters and Samspel constraints. Keep long template and exercise selectors and station-specific inputs for separate review, not blanket removal. Responsive audit now exercises actual touch count and rule changes, verifies pressed state and mixed-station configuration. PT overview removes redundant customer name from action heading and more-tools kicker; identity remains in active-customer bar, confirmations, dialogs and accessible navigation labels. New browser evidence required; no blanket approval or production changes.


## QUALITÄT 23 — same Samspel choices in composite and standalone
Found the preceding responsive-audit change referenced Playwright expect without importing it; correct the import before interpreting the new test result. Extend the same DnaChoice participant counts and compact count style to quick part settings and all four composite Samspel count selectors, plus composite Double EMOM switch and Engine Swap machine/metric choices. Preserve existing domain setters, validation and serialized fields; no new format or timer. Actual browser verification pending, particularly composite participant-count interaction and portrait/landscape overflow. Do not approve the files based on this source change alone. Production unchanged.


## QUALITÄT 24 — station direct choices and idempotent selection
Verified preceding head 681b84de432111c1375ebf04df2285f4f14c24f6 ordinary checks 46173081313 and independent Synchron job 141065635648 success; wider browser audit still running at inspection. Replace short same-machine slot count, mixed station count, task and metric selectors with DnaChoice. Re-selecting the current station task or station count must preserve metric and existing station prescription, unlike a real task change. Extend touch audit to increase/decrease station count and verify the chosen calories metric survives repeat taps on the current task and count. Long exercise selector remains unchanged. No production changes. New test evidence required.


## QUALITÄT 25 — library appointment direct customer and duration choices
2592108457e27f93780df78d20d49cecac7d7058 passed full CI and both browser jobs (46172813529). c4ae29bd7cb1edbb9f7f9589377ab323dd3dd4c8 passed ordinary CI 46173266828 and independent Synchron job 141066237978; broader browser audit still running. Use direct DnaChoice buttons for the small roster (1–8), leave a large roster selector, show empty-roster status, preserve explicit choice (never silently select a customer). Add 15/30/45/60 min presets alongside editable duration; preserve date/time input, existing future-date and appointment identity validation, request ID and retry lock. Disable actions for missing roster membership, and verify direct touch selection and disabled fields after uncertain save in the existing library journey. New test pending; no production changes.


## QUALITÄT 26–35 — consolidated ten-point usability and data-safety pass
Previous head c4ae29bd7cb1edbb9f7f9589377ab323dd3dd4c8 passed ordinary CI 46173266828 and both browser jobs 46173266847. Current starting head 6ba37e1235c33fd3d5323582ae6e1731e31dcbb2 ordinary CI 46173529539 and Synchron job 141067033041 passed; main audit still running. Ten scoped changes/checks: (26) direct PT primary goal, (27) direct training level, (28) direct current frequency, (29) direct weekly training days with string state preserved, (30) clear removed primary goal and validate on submit, (31) immediate submit lock for intake, (32) don't erase Synchron doses on repeated active level tap, (33) fixed WOD summary for an already selected single WOD and enforce eight-person selection cap, (34) direct rowing measurement choice with same-option no-op and direct ladder direction in standalone and composite, (35) expand appointment browser checks for no implicit customer and preset/custom duration interaction. No schema changes; no production writes. New test verification required; PT intake and preparation browser checks still needed beyond static CI.


## QUALITÄT 36 — 250 scoped browser checks
6ba37e1235c33fd3d5323582ae6e1731e31dcbb2 passed complete CI/browser workflow 46173529490. dc23325ed4e31c4f051146168c1a143aa3ddc838 passed ordinary CI 46174042960 and independent Synchron job 141068619055; main audit running when checked. Add isolated PT intake + Synchron preparation fixtures and a 25-check × 10-viewport matrix, including 693×320 landscape. Script reports each assertion, skipped/unexecuted checks, scenario errors, and screenshots; 250 passed is required, not inferred from launch. Tests cover fixed WOD, readiness, cap, repeated selection, dose retention, exact retry payload, role scope, primary goal removal, direct choices and double submit. Runs within existing PR-only suite. This is a focused stress matrix, not approval of the entire app or 250 manual reform rounds. No production changes.


## Risk-based closeout — exact candidate b592032
User-directed change: prioritize concrete functional defects and critical journeys, reuse successful tests when code and dependencies are unchanged, and stop repeating equivalent checks. CI 46196268783, policy 46196268835 and browser 46196268822 completed successfully at b5920321ecc60caff607ade45a51e4d333a2adff. Browser jobs 141138048582 and 141138048752 confirm independent Synchron, library/PT receipt recovery, paired EMOM, 250/250 scenario checks, 466 snapshots without failures, Chipper, composer, skill practice and isolated Tablet Lab. PT workbench had no page overflow at 320/360/390/430. This is scoped evidence, not exhaustive UI approval. The register preserves individual approvals and explicitly lists residual limitations and release blockers. No production deployment, physical-device verification or external anatomy/progression approval is claimed. Audit-only changes are separated from application code; no production workflow or release manifest is edited.
