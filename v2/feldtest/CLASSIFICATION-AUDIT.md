# FELDTEST 20K: classification audit, proposal only
The current mobile builder shows 17 top-level format buttons. The 20K engine distribution is intentionally balanced; it cannot establish which formats coaches prefer, nor that fewer options improve UX.

## Separate concepts
- Clock and termination: AMRAP (fixed time, count rounds/reps), For Time (fixed work, elapsed), EMOM (periodic starts), Intervall (fixed work/rest), Strength (sets/load), Eigen økt (free/quality). Chipper is a sequential fixed-work progression, distinct in UI because explicit exercise transitions are useful. Composite coordinates multiple blocks.
- Structure/presets: Couplet/Triplet (number of movements + AMRAP/For Time/Open), Tabata (fixed 20/10 preset, optional variations), Row Intervals (erg metric preset), Superset (paired strength sets), Complex (consecutive movement sequence), Stasjonssirkel (station rotation), Ladder (ascending/descending), Death By (periodic progression). These need their special rules and scores; do not collapse stored identities or silently convert older workouts.
- Purpose: standard, warmup, prep, build/technique, recovery, benchmark, assessment, rehab, recovery/mobility, other. Purpose does not determine clock.
- Execution: solo/partner/team and collaboration. No arbitrary incompatible choice.
- Result: derived from clock and explicit scoring exception, not a mandatory duplicate choice.

## Recommended staged design
8 primary choices: AMRAP, For Time, Chipper, EMOM, Intervall, Styrke, Eigen økt, Samansett. Remaining nine under context-specific special formats; Stasjonssirkel and Tabata accessible immediately from Intervall, Couplet/Triplet from AMRAP/For Time, Superset/Complex from Styrke; Ladder/Death By explicit special formats. Preserve direct access via search or full list. Do not change engine, existing WODs, scores or database. No UI removal until comparison of real action counts and error rates.

The first coverage suite enumerates a known inventory of 56 feature groups plus 17 format labels; missing checks remain zero. Source-derived list is not exhaustive until a full code/component review. Compare actual interaction counts and payload correctness before any classification UI rewrite. 
