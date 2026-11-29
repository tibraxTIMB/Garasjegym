# WOD / ØKT — redesign contract (2026-11-29)
Status: implementation pending; no production authorization. Baseline 86e14e4798d762656b6430bd21e40a3006743c92. Do not merge into legacy main. Preserve the existing workout schema and runtime, timer, PR, results, user data and Supabase. No migration for presentation changes.

## Non-negotiable objective
Touch-first, intuitively readable, one working surface. No nested decorative cards. Warm orange selected state with text contrast and a non-colour cue. All important actions have explicit accessible buttons; swipe is optional. All visible choices must have actual behavior. Metric only.

## P0 — reproduce and prevent
Four observed production failures: vertical letter-by-letter button labels; exercise rows collapsed into strips; EMOM time fields squeezed; bottom navigation obscures content. Reproduce in complete App shell, not just ui-audit.html's isolated Builder fixture. Assert element geometry, text wrapping, visibility/hit target, scroll reachability, fixed footer exclusion and keyboard/focus behavior. Capture every transition. Fail CI on failed assertions, not just record overflow. Baseline screenshots are evidence, not approval. Android/PWA portrait and landscape physical-device acceptance is required in addition to Chromium automation.

## P1 — architecture and navigation
Retain old builder temporarily for comparison, not as the new UI's nested rendering substrate. Separate presentation from schema adapter and runtime. One owner for each layout rule and one scroll owner per screen. Build new scoped styles, remove superseded overrides when replacing the route; do not stack generic !important patches. Fullscreen editing hides global navigation and restores it on exit. Safe-area footer, explicit back/next, draft preservation and deliberate discard. Desktop/tablet use available width, not a stretched mobile card. No destructive swipe without explicit action or undo.

## P2 — WOD setup (1/3)
Flat name row; compact format grid; show only legal format-dependent fields; execution selection independent of scoring format. Distinguish individual/partner/samspel from synchronized PT control (not a fourth exclusive workout format). Select legal work, swap and end rules with compatibility validation. Time controls are reusable min/sec clock + presets + exact input; never round entered seconds or force presets. For Time/Chipper support optional cap if schema permits; EMOM interval length and total length separately; pause duration, Tabata work/rest/rounds; all existing supported formats retained, including Death By, strength, For Quality, intervals, stations and composite. Validate before forward navigation.

## P3 — WOD content (2/3)
Flat ordered exercise rows, icon/name + immediate dose summary. Fullscreen searchable exercise library; retain selected order and scroll position. Explicit add, reorder, remove/undo and pause. Inline dose editing with appropriate metric units, RX/Scaled/Foundation and Intermediate when supported; male/female values side by side when applicable; RIR/%1RM optional. Exercise-specific inputs only. Existing shared keypad, time control, accessible action sheet and gesture classification should be reused through stable interfaces; support exact entry and native text/keyboard accessibility. Advanced controls progressively disclosed, not nested. Composite: warmup library entry is Del 0 with preview/edit-local-copy, then A, B, C...; active part clear, no hidden duplicate dose steps. Existing ordinary WOD remains a single workout definition.

## P4 — review (3/3)
Render actual WOD card using normalized saved payload; show format/time, execution and work rules, part order and relevant doses. Edit links return to exact context with data retained. Save draft/publish/tildel/use in session only through existing permissions and persistence path. No false success; explicit pending/error/retry, idempotent save.

## P5 — separate session composer
Økt = ordered references to existing WODs, optionally a warmup first (Del 0). Choose from library, see preview, reorder, remove; no recreation of underlying WOD. Preserve reference identity and local overrides according to existing schema; never silently edit the source WOD. Start or schedule/date/time/assign through existing PT/calendar contract. Separate from composite WOD (which remains supported).

## P6 — shared input and visual profile
One touch contract across builder, result, PT, calendar and library: clock for time, exact numeric keypad with decimal handling for doses, direct choices for short lists, searchable sheet for large lists, optional gestures with keyboard/button alternatives. No simultaneous native/custom keypad conflict. Minimum 44 CSS px for principal touch targets, 4.5:1 normal text contrast, readable text without arbitrary one-letter breaks. No global footer on fullscreen editor; ensure safe-area and dynamic viewport. Explicit focus management. Flat lists and dividers instead of boxes.

## P7 — verified integration
Test actual normalized payload across every allowed format and execution combination with timer, result, PR and PT scheduling; unsupported combinations must not be selectable. Save/reopen and edit without data loss. Simulate two clients and disconnect/reconnect with synthetic data. Verify normal, narrow/short landscape and tablet layouts (320/360/390/412/430 portrait, 693x320 and 844x390 landscape, 768/1024 tablet); long Norwegian and English exercise names and realistic catalogue size. Tests must demonstrate that known broken fixtures fail. Record distinct scenarios and executed assertions separately; never present the number as human reviews or complete journeys. Review screenshots individually and record evidence by commit.

## P8 — release
Candidate branch only until automated and physical-device evidence, schema compatibility, preserved existing data, review and explicit release decision. Record exact tested SHA, production build SHA and deployed artifact identity. No database changes or touching the unrelated projects. No claim of completed redesign until the actual UI is implemented and validated.
