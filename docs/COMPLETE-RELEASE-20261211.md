# Samla publiseringspakke · 11. desember 2026

Status: **under integrering — ikkje godkjend for publisering**.

Base: `61f29b3c9deafbe31e20eb72684149d20ebbaa50`. Existing production workflow 48713196817 must finish independently. Candidate code includes the earlier integrated PR pins, mobile builder and result improvements. Additional PT next-step coaching / dated load evidence integrated at `49ba3f6ec0a5cf71e8fa758d791a9b9399b4f8f3`, adapted to the current check-in workspace. Neither its browser test nor physical acceptance has yet been confirmed.

## Acceptance scope (all required; not a claim of implementation)

- Unified floating labels, compact custom input, clear visual hierarchy, dynamic homepage tiles.
- WOD builder: clear active part, common dose plus overrides, correct row units, persistent multiple independent drafts.
- Start and timer: minimum steps, large contextual controls, both orientations, early stop and skipped/shortened distinctions, screen wake.
- Results: one clear save, correction of deviations, no false reps/PR, correct historical readback, totals and units.
- PT: visible preparation, exact appointment/assignment/plan identity, optional progression practice and explicit mastery approval, journal baseline and retest.
- Partner: own work, YGIG/sync/swap and reliable personal history; no fabricated individual scores.
- PC: efficient Werkstatt tables, reliable exports, function checks.
- PR: eight configurable slots, exact variant names, cross-device persistence, accessible reorder and long press, valid metric-specific records; no inferred performance.
- Watch: separate compatible build and edge verification, format support, rowing score, save/recovery, physical Fenix/Venu testing. No inferred Garmin native strength or muscle-map support.
- Reconcile each open PR against current code; preserve newer fixes. Never merge old stacked branches blindly or mark a scope item done solely because a PR exists.

## Open change inventory (31 at capture)

| PR | Exact head | Disposition / required action |
|---|---|---|
| [#140](https://github.com/tibraxTIMB/Garasjegym/pull/140) | `8036db2a52353f17e9d7b02c284f37b3e670729c` | Previously integrated history/timer changes; verify exact behavior on this candidate, including total load and ascent. |
| [#139](https://github.com/tibraxTIMB/Garasjegym/pull/139) | `e95a3ff1dbeb08ded844bafadf51aca519fcbdf5` | Separate watch deployment: timed rowing AMRAP, deferred score, hardware and edge verification. |
| [#126](https://github.com/tibraxTIMB/Garasjegym/pull/126) | `5928d0076e1b22e7d7042969b363d9af77bde380` | Integrated in 49ba3f6e with current check-in workspace; targeted tests pending. |
| [#114](https://github.com/tibraxTIMB/Garasjegym/pull/114) | `24097623ffb17d2982e0d98b13e22dd10c4c043b` | Reconcile exact appointment launch and optional progression. |
| [#113](https://github.com/tibraxTIMB/Garasjegym/pull/113) | `18f24ceb153fc5f861d07d08bebff2b4808d18b6` | Readback implementation and tests found in candidate source; verify without duplicate rendering. |
| [#112](https://github.com/tibraxTIMB/Garasjegym/pull/112) | `964ed5d6cb64fecc96b1b94d17b1157743eb1cc0` | Reconcile synthetic coach/member test; no production data changes. |
| [#110](https://github.com/tibraxTIMB/Garasjegym/pull/110) | `0c774b33a45e2c909f05f1a3791243a32e7f977d` | Current source contains staleFixedRoundDraft guard; compare remaining coverage and behavior. |
| [#109](https://github.com/tibraxTIMB/Garasjegym/pull/109) | `d1ef4421e3ba0689719966eef8738b14a4c5f615` | Reconcile exact appointment to WOD assignment. |
| [#108](https://github.com/tibraxTIMB/Garasjegym/pull/108) | `c8d9f8c6823758f5641300216ea4d1a9ae67f80b` | Reconcile shortened EMOM and partial round registration against current runtime. |
| [#107](https://github.com/tibraxTIMB/Garasjegym/pull/107) | `f30838435692144faff753e1d0d512b87dd2fe62` | Reconcile PT progression programming and optional skill runtime. |
| [#102](https://github.com/tibraxTIMB/Garasjegym/pull/102) | `8bca19bd8e70728acc409ea9965ea057309d2b8b` | Reconcile settings/results separation against newer MyPage and PR pins. |
| [#100](https://github.com/tibraxTIMB/Garasjegym/pull/100) | `6eff9395497382cf96e4b67c3a2bc6af5f33ddf7` | Separate watch release; format-first controls and confirmation. |
| [#94](https://github.com/tibraxTIMB/Garasjegym/pull/94) | `259ce00a7156b9b5e30942966e53ae02d595171b` | Reconcile calendar UI and exact appointment selection. |
| [#93](https://github.com/tibraxTIMB/Garasjegym/pull/93) | `d7a2516d1d84fe4646b14bb2ba8428ba4f2db32d` | Reconcile shared-clock modes and personal log. |
| [#80](https://github.com/tibraxTIMB/Garasjegym/pull/80) | `fddbae249ce1c7a43a20fa949a81c14df6193038` | Reconcile actual-set corrections, muscle map and exercise names. |
| [#66](https://github.com/tibraxTIMB/Garasjegym/pull/66) | `f17ac23db279dfdaf91b40bbea9b626f34a71fd0` | Verify exercise and motion icon coverage. |
| [#63](https://github.com/tibraxTIMB/Garasjegym/pull/63) | `7f654f300a8da0d1233fc2932011c9d443017b25` | Reconcile score units and compact history. |
| [#60](https://github.com/tibraxTIMB/Garasjegym/pull/60) | `d3c7ffa0e37f9dbc69e1002dcf2903167f35925f` | Compare outstanding acceptance scope; avoid replacing newer source. |
| [#52](https://github.com/tibraxTIMB/Garasjegym/pull/52) | `6bb00ba670548aa9453ed1d9a9411cbaf05c3509` | Reconcile expired PT appointment handling. |
| [#49](https://github.com/tibraxTIMB/Garasjegym/pull/49) | `3e1e28475a78ce3ccaae7606e820341f9228c005` | Ops audit and migration evidence; no destructive or automatic data changes. |
| [#44](https://github.com/tibraxTIMB/Garasjegym/pull/44) | `2245ededbca72ce9ca685e67e1035ed702cbf7ed` | Reconcile mobile builder and interval changes against newer controls. |
| [#41](https://github.com/tibraxTIMB/Garasjegym/pull/41) | `b806bf050e13801a7c5a453fd68ccacaffd327a2` | Reconcile Chipper split behavior. |
| [#38](https://github.com/tibraxTIMB/Garasjegym/pull/38) | `913f0916556440b3062025a4dd304957fcfd4228` | Reconcile WOD workflow and safe termination. |
| [#37](https://github.com/tibraxTIMB/Garasjegym/pull/37) | `aaa29b1ecce55ffd77e2bcb70db76ce675f11dec` | Reconcile progression and coach approval. |
| [#36](https://github.com/tibraxTIMB/Garasjegym/pull/36) | `02ff3f5e401ecd3fb48c217365da5d9c553c50ca` | Reconcile motion icon coverage. |
| [#34](https://github.com/tibraxTIMB/Garasjegym/pull/34) | `53ff6988d58513dd59305b8f62293ae294846ae2` | Reconcile shared controls and floating labels. |
| [#33](https://github.com/tibraxTIMB/Garasjegym/pull/33) | `508ceabcc4bb3e2a6f923b43fe7c91a7e6e49d6b` | Reconcile direct library training and planning. |
| [#32](https://github.com/tibraxTIMB/Garasjegym/pull/32) | `1c9551d304c31e4fa81b141a03f9e5f4de195486` | Reconcile PT results and partner muscle maps. |
| [#31](https://github.com/tibraxTIMB/Garasjegym/pull/31) | `66e69583ce18f70a4f4456c7686aed1dccd0b542` | Reconcile Chipper and shared training. |
| [#19](https://github.com/tibraxTIMB/Garasjegym/pull/19) | `1734b799a5f3ee61fbd4aeb7f1add4ebbfbd3f18` | Reconcile partner and compact results. |
| [#18](https://github.com/tibraxTIMB/Garasjegym/pull/18) | `b12761f87022cfc36a674369c147ad50dac495fc` | Reconcile partner timer and result dosing. |

## Release gates

1. Record evidence and resolve all outstanding scope, with per-PR code comparisons and test results. No blanket closure.
2. Run full build/unit tests, isolated responsive browser audit, exact PT role and calendar scenarios, PR persistence and save readback, Werkstatt browser/export and release-artifact checks. All tests must pass; no bypass.
3. Validate separately any database migration, RLS and watch/edge deployment; protect user records. No fabricated live or hardware test claims.
4. Reconcile candidate with latest production head. If code changes after testing, repeat affected gates and full release gate.
5. Fast-forward production without force, then use separate explicit release order pointing to exact tested code. Confirm deployment job success and actual published version; retain previous known-good revision.
6. Confirm physical training and device acceptance separately. Any unresolved items remain open, not called complete.

## Reconciliation 11 Dec
- #109 and #110: all nonempty changed addition lines present in current source/tests (not an independent runtime acceptance claim).
- #107 / #114: progression helpers and most changes present; integration and exact appointment acceptance still require checking. Do not replace newer UI with older branches.
- #93: substantial partner runtime and UI changes absent; remain open, not declared complete.
- New code: shared reps/sets action scoped to active fixed-rep part and current level, with explicit apply; PR long-press and pointer reorder plus existing keyboard-operable arrows. Cross-device PR preferences and other metrics remain open.
- Fix legacy timer text assertions against actual contextual actions. Preserve the separate explicit release order; no production gate bypass.
