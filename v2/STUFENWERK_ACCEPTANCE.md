# STUFENWERK – scope and acceptance

Eight concepts only: strict pull-up, wall-supported handstand, power clean, toes-to-bar, pistol squat, push jerk, snatch, double-under. Reuse the existing PT progression templates and completion/approval model instead of creating competing programs. The pull-up ladder is now shared in skillProgressions.js. The other presets are in ptFlowPresets.js; the five new concepts are not added to the ordinary PT-program picker.

## Acceptance criteria for the candidate integration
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

## Candidate implementation and remaining gates
- Implemented ordered session skill parts, a manual practice screen, explicit practiced/skipped outcomes, a separate history field, and coach/member progression panels. The duration is a planning estimate, not a measured score or automatic completion. No standalone skill-only session; the existing ØKT composer requires at least one real WOD.
- Proposed pt_skill_progress table in supabase/preflight/stufenwerk_skill_progress_candidate.sql. This is REVIEW ONLY and is not an executable release migration. No production schema change has been applied. Confirm the authorization model (existing active user/admin/manager/assigned coach helpers), backup and owner approval, then test against an isolated database and convert to a real migration through the approved process.
- Each customer gets an explicitly assessed level, not a claim that every preceding drill was independently passed. Member reads own records only; no self-assessment. No automatic advancement from practice.
- Remaining: test browser layout and mixed runtime recovery; prove database/RLS write and read paths with synthetic coach/member accounts; link the selected customer's current stage into the session composer without silently changing the account that owns the workout; independently review the exact coaching milestones; verify production release gates. No claim of ready-to-publish or external certification.

## PT handoff refinement
The selected customer's assessed next step may be copied into the coach's local ØKT composer only after explicit confirmation. No customer identifier is included in the launch intent or workout payload; customer mastery stays in the independent assessment panel. This is not an assignment or synchron session. The signed-in member remains the log owner. Refuse handoff if a workout is already open or remote session locks apply. Suppress the coach's own recommendation on a customer-prefilled part. Actual customer assignment/synchron integration is outside this candidate until the respective contracts support skill parts safely.
The production project named garasjegym-2-test is not an isolated rehearsal database. Do not test-write to it. Database rehearsal remains required before approval.

## Production schema installation — 2026-11-28
Owner approved the additive migration and explicitly waived actual backup restore verification. Previous owner-reported backup exists; freshness/completeness not independently verified. Installed migration ledger: 20261128205528, stufenwerk_skill_progress. SQL identical to the candidate tested in full local replay 46186363475 (d0435e0), retained in preflight. Post-install read-only checks: RLS enabled, three policies, anonymous SELECT denied, authenticated SELECT enabled, authenticated DELETE and member_id UPDATE denied, assessed_level UPDATE granted subject to RLS, timestamp trigger enabled, zero assessment rows. No test data written. No existing rows or tables changed. This resolves the schema dependency, not external coaching review, full visual approval or app deployment.
