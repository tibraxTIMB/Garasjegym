# STUFENWERK – scope and acceptance

Eight concepts only: strict pull-up, wall-supported handstand, power clean, toes-to-bar, pistol squat, push jerk, snatch, double-under. Reuse the existing PT progression templates and completion/approval model instead of creating competing programs. Existing pull-up preset is in PTStudio; the other presets are in ptFlowPresets.js.

## Required next integration (not implemented by the preset changes)
- Add a separate skill block to ØKT composition, mixed with WOD references in the chosen order. It is not a WOD or an artificial WOD format and never writes to the WOD library.
- Choose a concept, current step and optional duration (default 10 min, 5–15 suggested, open time possible). Show one stage with its drills and criterion. Optional clock; no competitive score, RX/Scaled/Foundation, PR, or automatic advancement.
- PT customer identity must be explicit; use existing authorization and durable customer-specific progress. One tap "Godkjenn steg" after assessment, with explicit save feedback; allow repeat and correction. Never infer mastery from completing a session. Customer can read current and achieved stages but cannot self-approve. Reuse existing PT step/status records if schema and RLS support the intended independent per-customer progress; otherwise require a reviewed migration and owner approval before production.
- Multiple skill blocks must not interrupt WOD timer state, source snapshots, group/synchron, history or recovery of drafts. Preserve the usual touch design: large clear actions, compact details, existing arrows/reordering. No new dashboard, leaderboard, or auto-programming.
- Existing progression templates remain intact. Drill names do not silently add new exercises or replace library IDs. Reconcile actual current production catalogue before linking drills.
- Test coach/customer isolation, repeated practice, explicit assessment, undo/correction, order, cancellation, offline/error behaviour, mixed sessions, responsiveness and no fake WOD or PR. No production test writes.

## External references
Published coaching guidance was reviewed; the local milestone thresholds are proposed coaching checks, not validated certifications or direct external sign-off. Seek an independent qualified coach's review before labelling these GarasjeGym-specific ladders externally approved.

- Pull-up: https://www.crossfit.com/pro-coach/ask-a-coach-strict-pull-up-before-kipping
- Handstand: https://www.crossfit.com/essentials/hspu-and-you-master-the-movement
- Clean: https://www.crossfit.com/essentials/squat-clean-progression and https://www.catalystathletics.com/article/122/Ask-Greg-Moving-Faster-Under-the-Bar/
- Toes-to-bar: https://www.crossfit.com/pro-coach/ask-a-coach-how-to-teach-coach-toes-to-bar
- Pistol: https://www.crossfit.com/essentials/gymnailing-it-pistols-and-overhead-squats
- Jerk: https://www.crossfit.com/essentials/the-power-of-progression-part-1-push-jerk
- Snatch: https://www.crossfit.com/essentials/the-power-of-progression-part-4-squat-snatch
- Double-under: https://www.crossfit.com/essentials/from-single-unders-to-double-unders
- Short skill practice and scaling: https://www.hwpotraining.com/blog/mastering-workout-scaling

These are reference-informed local adaptations. The PT must consider pain, safe equipment, adequate space, readiness and supervision, particularly for inversions and overhead lifting. Milestones are not a requirement to train an advanced skill.
