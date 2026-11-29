# Leonardo C / VOLT — parallel candidate
Base 4e590954461ac74015470f93be968b23f44d9eb4. LC02 foundation only; not a completed migration or release.
The entry imports the existing v2 App and its real runtime, not lab fixtures.
The production entry, package manifest, lockfile, release manifest, and database are unchanged.
Use Node 22: install v2 dependencies with npm ci; then in v2/leonardo run npm install --ignore-scripts --no-audit --no-fund, npm run build, npm run preview. Open /Garasjegym/ on a separate localhost origin.
No production credentials, production browser sessions, or production service workers. Use isolated test configuration only; empty credentials are appropriate for build/boot smoke.
The parallel package pins direct dependencies; capture and review its generated lockfile before acceptance. The current entry uses IonApp and VOLT tokens; existing feature components are not yet converted to Ionic. Existing public assets are not copied in this first foundation build; full asset isolation and fixture browser integration are pending.
LC03–09 require actual component integration, tests of the real timer/result and roles, isolated data and physical-device limitations. Do not merge or deploy on the basis of this foundation.

## Browser finding — PR #39, run 46235125018 (head da56dd1c4c96ad3a1f8bc16313c95d7ac6b9e782)
Build and ordinary CI passed. Library/PT appointment recovery passed. Paired EMOM start, Synchron result correction and 11 preparation/intake viewport scenarios failed on controls outside the viewport (154/250 checks executed successfully, 96 not executed). The candidate overrides Ionic's viewport-locked app shell to retain existing document scrolling. This is a targeted hypothesis, not a verified fix until browser CI passes. Existing assertions unchanged. Policy rehearsal skipped; no production data touched.

## Integration checkpoint
- ab56d1b: build, 250/250 matrix, paired EMOM and two-context Synchron passed (run 46236069277).
- e5d6e9b: same 250/250 and Synchron passed, but expanded audit found SVG hit-target failures and PT schedule selection assertion timing (run 46236550828).
- 81a0246: lockfile, media build and ordinary CI passed; extended browser suite still running at this checkpoint.
- Shared keypad uses Ionic buttons; native input focus and validation remain intact. Shared confirmation and choice sheets retain native focus trapping, safe destructive styling, keyboard and swipe behavior; VOLT styles now cover these surfaces and existing dosage selectors.
- Full production integration, all screen migrations, physical Android validation and release approval remain pending.

## Consolidated integration
Ported the L01–L10 flow-fix files from fix/leonardo-flow-20261129 after verifying no overlap with the parallel renderer changes. This includes explicit composite termination, optional generic warmup, active part grid, independent all-level FLOW dosing and anatomy labels. Tests on the combined candidate are required.
The normal v2 production entry now has a build-time opt-in: GG_UI_ENGINE=leonardo-c npm run build after npm ci in both v2 and v2/leonardo. Default is native; there is no production workflow or release order change. Both entries use the real App and the same VoltUiShell. CI builds the opt-in entry without credentials and verifies the real startup; all feature journeys still use isolated browser fixtures. Full physical-device and release validation remain necessary.

## Release candidate — normal build path
7255007 passed ordinary CI 46239896944 and isolated CI 46239896909: 250/250 functional checks, 466 responsive snapshots without failures, full startup smoke, shared Chipper, YGIG, session composer and isolated Synchron. The next candidate makes VOLT the default of the normal build **on this branch**; npm prebuild installs its checked-in lockfile. GG_UI_ENGINE=native npm run build builds the fallback. Both builds must pass CI; no release marker, production branch, database or live deployment is changed. PR #39 remains the review boundary. Real Android/device and live service-worker update verification are not established by fixture CI.

## Visual coherence pass
The earlier responsive artifact mixed VOLT ui-audit.html with native video-demo.html. The visual-review candidate routes both isolated harnesses through the same VoltUiShell as production. Verify both entry points, palette, navigation and overflow before interpreting screenshots. Member-facing home/PT/profile controls are unified without changing data, timer semantics or workflows. Keep native help recordings and production release marker unchanged.
