# GG DESIGN DNA

Shared control contract, first migration slice. No database change.

- Number entry: direct Floating Label Input is the default for editable dose and result fields. DnaKeyMatrix remains an explicit optional alternative with the same positions and contextual validation; never force a second editor for ordinary entry.
- Time: duration is compact by default with analog dial optional; calendar date/time remain native semantic fields with shared sizing. Clock time and elapsed duration are distinct concepts.
- Choice: direct visible choices for PT scheduling; long selections remain in existing accessible choice sheets.
- Switch: timer preferences are switches; completion and multi-selection remain checkboxes.
- Sheet: explicit close plus optional downward handle gesture; no swipe capture on scrollable content.
- Do not change source WOD, session, result, permissions or timer semantics as part of a visual refactor.
- Follow-up: audit all remaining dropdowns and details by actual role/format; migrate date/time, information sheets, confirmation dialogs and navigation in scoped batches; preserve keyboard and screen-reader controls. Full device audit is a release gate, not an assumed result.

## Permanent input standard – Floating Label Input (2026-12-13)

Mandatory default across GarasjeGym mobile, tablet and Werkstatt for ordinary editable numbers and text, including WOD builder, PT plans, result registration, log corrections, profiles and settings. This is an interaction contract, not merely a colour or typography preference.

- The empty field shows its descriptive label in the box. On focus or when a value exists, the label moves to a small, persistent upper position; the entered value remains large and readable in the same box. On clearing and leaving focus, the label returns. Field height, neighbouring positions and layout stay stable.
- Type directly in the field; do not open a modal, bottom sheet, separate editor, or mandatory custom keypad for an ordinary input. Preserve contextual numeric/decimal keyboards, direct hardware typing, accessibility labels, next-field navigation and existing validation. The compact custom keypad and presets may be optional alternatives, never an extra compulsory step.
- Use shared component styles and semantic inputs, visible focus, readable contrast, accessible error states, adequate touch targets and reduced-motion support. A placeholder alone does not replace an accessible name. A value of zero is a value, not empty.
- Keep format-specific choice controls, switches, date/time pickers and genuinely complex workspaces appropriate to their tasks. Do not convert a choice to free text or compromise data integrity just to satisfy appearance.
- Migration is app-wide, in scoped tested batches: WOD creation and edit, PT and planning, results and correction, profile/settings, then remaining legacy forms. Werkstatt may use compact spreadsheet inputs with persistent column labels where floating labels would duplicate the header. No new ordinary input may introduce mandatory secondary editing. Verify empty, focused, populated, cleared, invalid and keyboard-next states on real components before each release.
- A documented standard or one migrated screen is not evidence of a completed app-wide migration. Record remaining exceptions and physical device validation separately.
