# BEWEGUNGSWERK acceptance gate

A historical migration manifest is a regression fixture, not the live catalogue or its size.

Before approving a release affecting exercise identity, read the current active exercise catalogue using the verified production binding in docs/OPERATIONS.md. Read only name, equipment, category and system/custom classification; never write test data. Compare each active record against the exact candidate motion resolver and SVG registry. Keep custom records and account data out of public GitHub. Record aggregate coverage, not personal data. Recheck after changes and before release.

A rule match is not visual approval. Check each distinct variant for correct anatomy, motion and equipment, distinguish similar movements, check actual rendered views in portrait and landscape and verify the timer, builder, cards, results, PT and group/samspel journeys. Never infer an active movement for self-paced formats without a reliable position in the workout. Detail actions must not select an exercise, advance the timer or change scoring. Preserve visible alternatives to gestures and accessible touch targets.

New/custom exercises with no confirmed movement illustration must retain a safe neutral fallback and be counted as pending review, never silently counted as illustrated. Catalogue reconciliation and visual acceptance are developer responsibilities, not owner-side chores.

Do not merge or issue a release order while any mandatory acceptance gate is unresolved. Use KLARHEIT and the ordinary browser, Tablet Lab, artifact and Pages gates.

## Read-only catalogue checkpoint — 2026-11-28
Audited candidate 3492c6a508865e5ae54cc8583f8f68d8f9b95983 against the verified production binding: 235 active records (227 system, 8 custom by creator-null classification); all 235 names resolve to a registered pose, 105 rules, 88 poses, zero missing. Only name, equipment, category and origin classification were read; no custom names or personal data exported. Coverage is not correctness. Found and corrected Hang Squat Snatch (overhead receiving position) and Jefferson curl (dedicated flexed-trunk pose, not arm curl) on the candidate; targeted regression tests added. Final rendered visual inspection, other distinct movement variants, start/end illustrations and full visual/anatomy approval remain outstanding. No production writes. Production metadata also confirmed public.pt_skill_progress is absent; STUFENWERK requires an isolated schema/RLS rehearsal and approval before release, not a production test write.
