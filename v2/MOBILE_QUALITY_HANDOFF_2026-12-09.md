# Mobile quality handoff · 9 December 2026

Development only. The restore branch `backup/integralwerk-before-16h-20261209`
references verified Pages revision `996bfa0d8e6c83196d5952e8b58823da2cca8a7d`
([Pages run 48341860102](https://github.com/tibraxTIMB/Garasjegym/actions/runs/48341860102)).
It preserves code and release configuration, not member data. Do not restore it
into production without the normal release gate.

## Product cuts

- Home prioritizes a started session, then today's training. A direct
  assignment uses its planned date and time, not its separate deadline.
  The public Daily WOD and the personal session retain distinct identities.
- Opening the personal plan is navigation, not a write. Removed the unused
  assignment-badge polling and preference update; reminders and actual
  assignment data were not modified.
- PT can open the same date/time mover from the plan menu or calendar. The
  previous date, time, plan ID and version are checked before an update.
- Home, library and Train all decide the shared Daily WOD in Europe/Oslo.
  This does not change the local date in a manually entered training result.
- EMOM review states total time, interval count and cadence, without changing
  the engine or the difference between rotation and a same-interval complex.
- ACTA can clear one erroneous result set, keeping the prescription, other
  sets and clock data. The timer retains the actual workout origin on reload.
- Week history can step backward and forward without leaving the list. An
  earlier result opens its own workout detail and returns to the selected week.

## Reference translated into product

[TrueCoach's calendar and programming visibility](https://help.truecoach.co/en/articles/3047881-client-due-dates)
is a useful example of keeping time-related actions in context. In GarasjeGym,
the coach moves the existing plan entry; the member sees the agreed appointment
time directly, distinct from any deadline, on a shared mobile design.

## Reproduce scoped verification

Use synthetic backends only. Never point a browser fixture at production.

- `npm test` and `npm run build` in `v2/`; also
  `node scripts/check-tablet-lab-artifact.mjs`.
- Built app configured to `https://formwerk-audit.supabase.test`: run
  `scripts/formwerk-home-browser-test.py` separately with
  `FORM_PERSONAL_TRAINING=1`, `FORM_WEEK_NAVIGATION=1`, and
  `FORM_OSLO_WOD=1`. Run `scripts/pt-unified-move-browser-test.py` and
  `scripts/member-appointment-browser-test.py` against the same isolated host.
- Synthetic `npm run help:demo`: run `scripts/acta-clear-set-browser-test.py`,
  `scripts/acta-timer-origin-browser-test.py` and
  `scripts/emom-timing-browser-test.py`, using the respective local port
  variables. The responsive matrix is `scripts/responsive-audit.py`.

Desktop Chromium with mobile viewports is not a physical phone or Garmin
test and does not validate live permissions or data. Still check the exact
coach → member → timer → result chain, partial vs completed classification,
device wake behavior and physical training use before considering a release.
