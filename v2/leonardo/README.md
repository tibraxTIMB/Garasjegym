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
