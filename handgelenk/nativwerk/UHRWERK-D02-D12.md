# UHRWERK D02–D12 design pass
D01 regression repaired: previous source test required a build identifier on home; now asserts it is absent and visible primary action exists.
D02: source-driven render harness used; Garmin simulator screenshots and real font/contrast measurements are NOT available here. No claim of visual approval.
D03: actual time phase and interval context, no repeated rest label, preserve EMOM/Fran dose and timer semantics.
D04: eligible Garmin strength action also in selected workout preview, normal START stays HANDGELENK; no automatic handoff.
D05: plain-language set editor labels; existing touch and edit commit rules preserved.
D06: regression tests for physical MENU, selected immutable plan and exclusive training; no new tap route.
D07: avoid repeated pulse summary when graph disabled, show missing signal honestly.
D08: clearer automatic transition text; pause native-like focus from D01; no changes to timing.
D09: distinguish Garmin activity saved from local log saved; no claim of GG sync from local state.
D10: clear sync label, retain remote designValue/profile and existing controls; no additional remote feature.
D11: native menu subtitle spacing scales with actual item height and measured labels; focus text height guard. Actual MIP visibility remains a hardware check.
D12: both-device CI plus all synthetic render/routing, FIT and isolated PostgreSQL regressions. Release only when latest CI and hardware verification pass. No production deployment or added library. Remaining design work requires real simulator or device screenshots, hands-on usability and actual visual review, not further speculative redraws.