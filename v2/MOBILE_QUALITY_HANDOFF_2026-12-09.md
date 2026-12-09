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
- Launching a WOD not yet in the cached library fetches that one item. If it
  is unavailable or the user leaves, no unintended workout starts. For a
  personal assignment while online, the app confirms the exact active link
  before opening; existing offline cached training is unchanged.
- After performed warmup, the existing fullscreen timer opens the first
  part ready to start. The accent goes on “Start del A”; “Om 10 sek”
  is a secondary choice with a full accessible label. No intermediate dialog,
  auto-start or new screen. Skipped prep still leaves the timer idle.
- EMOM review states total time, interval count and cadence, without changing
  the engine or the difference between rotation and a same-interval complex.
- ACTA can clear one erroneous result set, keeping the prescription, other
  sets and clock data. The timer retains the actual workout origin on reload.
  Ending an individual AMRAP before its target records a partial attempt.
  Proposed repetitions stay separate from measured inputs and may be explicitly
  confirmed where there is one unambiguous target.
- Week history can step backward and forward without leaving the list. An
  earlier result opens its own workout detail and returns to the selected week.
  The detailed report's code is loaded in history-related views, not on
  ordinary home startup. If it is unavailable, the log stays usable.
  Closing and reopening an entry cancels the old requests, including when
  the old response refers to the same log ID.
  If the exact result or its sets cannot be loaded, the app no longer
  mistakes that for a workout without saved sets. It shows a retry for
  the same entry, without opening edits or losing the selected week.
- Saved workout detail shows a completion check only when the stored outcome
  supports it. Legacy rows without outcome evidence, partial results, and time
  caps keep honest, visibly distinct badges. Personal note edits check the exact
  opened revision; a conflicting save keeps the draft in place instead of
  replacing a newer note. Timer/system text is preserved. The week list and
  both charts now use the same evidence: a legacy explicit time cap or
  partial status cannot become a green completion or inflate a weekly count.
- Coach history also distinguishes closed plan slots from measured workout
  outcomes. Opening an already-linked result checks that exact returned ID;
  the list does not request each result eagerly.
- Staff manual completion requires the still-selected client, exact ready
  plan row, expected revision and a matching saved receipt; a concurrent
  cancellation or linked result cannot become a success toast.
- PT week reuse shows the selected customer, target week and exact element
  count before saving. It does not recreate cancelled or archived work, or
  copy results. Every new row must confirm its intended plan, date and sequence
  before the app reports success. A missing receipt refreshes the plan and
  asks the coach to check before retrying.
- Replacing a WOD on a planned session keeps its schedule, progression
  criteria and coach context. An already-started session cannot be replaced
  from this menu. Stale revisions and mismatched save responses do not
  overwrite a newer plan or dismiss the WOD picker.
- Before assigning a WOD to an existing PT appointment, the app checks that
  the exact appointment still belongs to the selected customer and matches
  the displayed start time. A moved, cancelled or mismatched appointment
  keeps the current draft and asks the coach to reopen the appointment. The
  pre-save check is not a database transaction lock.
  Direct and plan assignments now confirm each requested ID before showing
  success. An ambiguous response keeps the draft open and prevents a blind
  second save. The coach is told where to check before trying again. The WOD
  week planner can verify the same dated assignment on retry with an
  unchanged draft, without inserting a duplicate.
- Home opens the exact chosen skill ladder, expanded at the top with no
  unrelated full-history query. Completed skills stay off Home.
- Group enrollment and cancellation require an actual matching server receipt.
  An unconfirmed action refreshes the booking state without claiming success.
  A class card has a native details button with separate booking actions.
  Focus moves inside its details dialog and returns on Escape. Staff edit
  opens above (not behind) details and retains its draft until save verification.
  Attendance actions also show success only after one verified change.

## Reference translated into product

[TrueCoach's calendar and programming visibility](https://help.truecoach.co/en/articles/3047881-client-due-dates)
is a useful example of keeping time-related actions in context. In GarasjeGym,
the coach moves the existing plan entry; the member sees the agreed appointment
time directly, distinct from any deadline, on a shared mobile design.

## Reproduce scoped verification

Use synthetic backends only. Never point a browser fixture at production.
Run the integrated suite with `bash v2/scripts/run-mobile-acceptance.sh`
from a committed development checkout with app and Playwright dependencies.
`GG_CHROMIUM` is optional when Playwright has its own Chromium installed.
The [W3C button and dialog patterns](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
guided the group modal focus tests; they are not a claim of full screen-reader testing.

- `npm test` and `npm run build` in `v2/`; also
  `node scripts/check-tablet-lab-artifact.mjs`.
- Built app configured to `https://formwerk-audit.supabase.test`: run
  `scripts/formwerk-home-browser-test.py` separately with
  `FORM_PERSONAL_TRAINING=1`, `FORM_WEEK_NAVIGATION=1`, and
  `FORM_OSLO_WOD=1`, and `FORM_SKILL_FOCUS=1`. Run `scripts/pt-unified-move-browser-test.py` and
  `scripts/member-appointment-browser-test.py` against the same isolated host.
- Synthetic `npm run help:demo`: run `scripts/acta-clear-set-browser-test.py`,
  `scripts/acta-timer-origin-browser-test.py`, the two `scripts/acta-amrap-*.py`
  tests, and
  `scripts/emom-timing-browser-test.py`, using the respective local port
  variables. The responsive matrix is `scripts/responsive-audit.py`.
- `python v2/scripts/group-booking-trust-browser.py` builds a separate
  Tablet Lab test copy to verify confirmed bookings, waitlist, cancellation
  and missing/stale receipts with only synthetic rows. The companion
  `v2/scripts/staff-class-edit-browser.py` checks the editor and exact save
  confirmation under an isolated staff account.
  `v2/scripts/staff-group-attendance-browser.py` covers a missing receipt,
  present/absent/reset and unchanged waitlist rows.

The built-app cross-role fixture `scripts/directive5-pt-plan-member-e2e.py`
runs the same coaching-to-history chain in two isolated signed-in contexts.
`DIRECTIVE5_REQUIRE_EARLY_TRUTH=1` also requires the 16/480 second attempt
to have partial status and measured load without copied planned reps.
Use `DIRECTIVE5_COLD_WOD=fresh`, `missing`, or `leave` to cover stale
library, missing workout and navigation before a delayed response.
The measured-only journey uses two mobile widths and two synthetic sessions:
Box Jump manual 60 cm and RowErg 360 seconds/1234 m. Each saves one exact
assignment-linked result, validates its history readback and does not invent
reps or a six-minute RowErg PR. This does not alter any existing workout.
The fullscreen audit checks timed and untimed preparation in both
orientations, deliberate early finish, skip and paused/running restoration.
Desktop Chromium with mobile viewports is not a physical phone or Garmin
test and does not validate live permissions, device wake behavior, or data.

## Separate PT-plan progression behavior

A saved workout's `result_data.completion_status` and its linked PT plan
row's status are separate. The app now labels owned
linked results honestly in the plan and calendar, including “Delvis
gjennomført”, “Tidsgrense nådd” and unknown outcomes; it leaves progression
rules unchanged. In a disposable in-memory PostgreSQL/WASM probe,
the checked-in `pt_flow_fixture.sql` and `pt_flow_unlock_candidate.sql`
allowed saving an `incomplete` attempt and nevertheless set the linked
plan row to `completed`. In a sequence plan without an approval requirement,
the next row became startable. The lower-level workout writer in that fixture
is a stub; no live hosted behavior, data or permissions were tested.

Do not "fix" that discrepancy by dropping the PT link in the browser.
A future database change must keep each attempt linked to the correct member
and plan row, avoid advancing progression until its explicit criterion is met,
and preserve existing records, idempotent retries and PT/role boundaries.
Rehearse the current and proposed behavior on a fresh isolated database.
`v2/supabase/preflight/pt_flow_partial_observation.sql` reproduces the current
behavior only in a disposable database and rolls its fixture back. The future
gate should cover a failed/partial attempt, complete result, idempotent retry,
coach approval and preservation of previously saved attempts. Nothing in the
observation changes deployed database functions or permissions.
