# HANDGELENK – Master development directive

Operational distillation of the owner's 20-part directive, 6 December 2026. Applies to Fenix 7 Pro and Venu 3S; preserve Vivoactive 4 compatibility. It supplements existing architecture and release gates. Do not treat a target as an implemented feature.

## Purpose and user
1. A wrist-native training companion, not a miniature admin app. Less administration, more training.
2. Every feature must help training, require minimal actions, and work at high pulse with sweaty hands.
3. Design equally for athletes, low-digital-literacy customers, older users, and PT clients. Plain Nynorsk, no internal project terminology.
4. Mobile owns planning, administration and detailed analysis; watch owns workout execution when chosen, including downloaded workouts offline. Avoid duplicate input.

## Device, visual and interaction rules
5. Shared training engine; Fenix fully button-operable, touch optional; Venu touch-first with hardware fallbacks. Verify actual API/device profile rather than assume equivalence.
6. Black, warm orange, high contrast, large primary numbers, clear hierarchy, functional icons and progress where useful; never colour alone.
7. Home prioritises actual daily or relevant assigned workout, connection status and a single start. Cached old plans must be labelled truthfully.
8. Contextual menus: today's workout, my workouts, quick timer, history, connection, settings. Merge duplicates; keep diagnostic and experimental paths out of normal use.
9. Format-aware screens: AMRAP time/rounds; EMOM interval/next exercise; For Time elapsed/progress/cap; strength sets/reps/load/rest; Tabata/intervalls work/rest; complexes sequence/cycles/load; preparation exercise/dose; compound current/next part.
10. Predictable live page sequence: timer, exercises/progress where relevant, pulse, optional rounds/sets. No forced configuration. Page changes never interrupt timing.
11. Relevant prompts for current/next exercise, prescribed dose, prior load as suggestion, rest and progress. Sparse meaningful vibration.

## Results and reliability
12. ACTA principles: only relevant fields (kg, cm, reps, cycles, hold time, score, distance/calories/time); distinguish prescription from performed result. No invented sets. Detailed entries may be completed on phone. Idempotent sync.
13. Start/pause/lap/back/save consistent; long press never sole essential path. Destructive actions require confirmation. Test whole journeys.
14. Distinguish phone connection, GG auth, cached plan freshness, pending and acknowledged results. Local continuity, durable queue, bounded network traffic, no duplicate saves.
15. Private sideload: no dependency on Store settings metadata. Validate stored values and responses, recover interrupted sessions, preserve unsent data, controlled updates. Do not promise unsupported Garmin-native exercise mapping.
16. Accessibility: glanceable text, large targets, clear next action and recovery; test physical controls and low vision.
17. Prioritise essential, beneficial, optional, remove/move-to-mobile. Quality measured by ease and reliability.
18. Review function, flow, navigation, visual quality, accessibility, hardware, stability, sync, regression and further simplification each iteration. Preserve existing functioning data and engine.
19. Test launch, current/assigned plan, start, buttons/touch, laps/sets, pause/resume, composite, disconnect/reconnect, save/sync/history, interruption, invalid preferences and upgrades. Distinguish JS/source checks, compiler, simulator and physical acceptance. Do not call compilation physical success.
20. Work within existing HANDGELENK, not parallel engines. End goal: user can open GarasjeGym, find their workout and complete it unaided.

## First implementation slice
- Shared single plan-start path, optional mirroring via preference.
- Fixed format-aware data-page order, separate hardware navigation retained.
- Private settings descriptor disabled; safe property fallback; physical reboot regression still outstanding.
- Simplified home/connection actions; retain explicit pending-results retry.
- Follow-up gates: actual device screen rendering and usability; stable private signer; physical Fenix/Venu reboot and upgrade; offline and end-to-end sync; ACTA measurement schema and native FIT accuracy.

## Permanent Native Excellence gate (8 December 2026)
The [Native Excellence directive](NATIVE-EXCELLENCE-DIRECTIVE.md) and its [feasibility ledger](../nativwerk/NATIVE-EXCELLENCE-FEASIBILITY.md) are required reading before further HANDGELENK changes. Maintain the evidence ledger, consult official Garmin SDK and UX documentation first, and distinguish source, compiler, simulator and physical acceptance. No release or architecture change from this research branch without owner approval.

## PRÜFWERK quality laboratory
The [PRÜFWERK master concept and acceptance gates](PRUEFWERK-MASTER.md) govern all further HANDGELENK QA. Separate each evidence level; no release if a critical gate is blocked. This is an internal quality regime, not customer functionality.
