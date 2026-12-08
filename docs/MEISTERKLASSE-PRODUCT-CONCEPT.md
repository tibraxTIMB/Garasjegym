# MEISTERKLASSE — product concept / 8 December 2026

Status: design proposal and acceptance contract, not implemented UI or release approval. Extend GESAMTWERK G01–G15; preserve existing product identity, production data, permissions, zero-cost operating model and known working paths.

## Product promise
**Mindre administrasjon. Meir trening.** A member does not need to understand a timer engine, workout schema, Garmin transport or database. A coach can prepare and follow up; an administrator can manage and export. The same workout and actual result mean the same thing across platforms.

## Idea workshop: choose the strongest idea, not the most features
| Idea | Value | Risk | Decision |
|---|---|---|---|
| One contextual main action on Home | Less decision load | Hiding a different valid choice | Prototype; secondary choices always reachable |
| Unified before/during/after journey | Reduces navigation and terminology | Changing stable launch/save contracts | Adopt progressively, retain canonical routes |
| Shared workout card / result evidence | Consistent PT, member, PC and watch | Overgeneralization of format-specific needs | Adopt semantic contract, platform-specific presentation |
| Automatically count every exercise on watch | Less typing | False measured results, inaccurate native maps | Reject unsupported inference; use explicit confirmation |
| One universal layout for all platforms | Less implementation effort | Poor desktop/watch usability | Reject; share concepts/tokens, not identical layouts |
| Extra badges, points and challenges | Potential motivation | More visual noise | Defer; preserve existing rank/PR |
| Native keypad for all input | Familiarity | Obscures timer | Keep custom numeric pad; native keyboard for ordinary text, accessibility fallback |
| Single "everything" admin screen | Easy discovery for developers | Too much complexity for members | Reject; role-based workspaces |

## HEIM — choose the next useful action
Order of precedence for the primary action: active local or paired session (resume/finish safely), unresolved saved-result status (inspect/recover), confirmed upcoming/today personal session (prepare), available Daily WOD (view/start), free training when no planned session. Never silently select a PT assignment, switch participants, auto-start or overwrite a draft. A future PT appointment must not displace today's available training. Show daily and personal as distinct secondary choices when both exist. Existing top-level navigation remains discoverable. Rank, history and coffee remain, but are visually subordinate. No duplicate resume action. For coach, a separate compact preparation card with time/client and explicit open, not a competing primary training button. Avoid displaying detailed coach notes on shared tablet home; only authenticated intended coach workspace.

## ØKT — before / during / after
Before: title, parts, actual intended dose, equipment and a single Start. Show scaling / changes only when relevant. Optional technique practice 5–10 min independent of WOD, never auto-approve mastery.
During: time dominates, current movement, dose, next movement, progress, one explicit primary action. Pause/continue and finish available with stable placement. Format rules:
- AMRAP fixed repetitions: round + remaining reps; optional deviations; do not present planned work as actual.
- AMRAP mixed units or partner: separate units and individual contribution, no invented total.
- EMOM 1–7: elapsed interval is opportunity, not proof; confirm actual work, rest slot never logs; ambiguous multiple movement slots retain explicit detail.
- For Time / 21–15–9: clear sequence and remaining reps, cap/partial distinct; completion does not imply exact load unless confirmed.
- Strength: editable set grid, copy valid weight to eligible blank rows only; preserve explicit zero and deviations.
- Chipper: progress per goal; time and remaining work distinct.
- Tabata/interval/stations: work/rest/transition explicit; time-based completion separate from measured dose.
- Warmup, skill, mobility, pause: minimal completion and coaching notes, no invented PRs.
- YGIG/sync: current role, switch, independent logging; no partner identity guessing.
After: show the score first, editable deviations, one explicit save after valid review. Local draft, pending upload, server acknowledgment, Garmin/FIT status are separate. No toast saying saved before acknowledgment. Preserve all safety and access guards. Avoid storing additional personal data on shared screens. 

## Platform expressions
Mobile: thumb reach, big action, concise cards; no desktop spreadsheet as mobile UI.
Tablet: landscape timer, distance readability, wake-lock status, low distraction and no private PT notes in shared display.
WERKSTATT: real PC tables, keyboard focus, quick filter, bulk preview, confirm destructive actions, Excel two readable sheets by default plus detailed evidence only when requested. Plan and recorded dose visibly separated.
HANDGELENK: current activity dominates, stable hardware buttons/touch, short terms, no dense lists. Native Garmin strength player only for verified eligible workouts. Native FIT SET and muscle-map readback is separate evidence; no invented exercise IDs or automatic historical imports.

## Design standard
Use existing palette and typography, one accent for primary action, semantic color plus text/icon for status. One primary action per context (not necessarily only one button). Interactive target minimum 44 CSS px on touch, aim 48 px on result fields; normal text contrast at least 4.5:1; focus visible and keyboard navigation. Test reduced motion, scaling, 320px through desktop, Garmin MIP/AMOLED with actual device inputs. Do not rely on color alone. Ordinary labels in Nynorsk; developer operation names not exposed as navigation. Keep established WOD/AMRAP/EMOM terms where useful with plain-language explanation.

## Quality gates and measurement (targets, not measured claims)
- From Home to prepared Daily WOD or assigned workout at most two deliberate actions; start still explicit.
- Return to active workout in one action; no route can replace it without explicit decision.
- Fixed-rep AMRAP result review: confirm rounds/remainder + relevant exceptions, one save.
- Every displayed result clearly distinguishes plan, confirmed performed, completion-only, partial, skipped, unknown and team.
- All current features reachable by intended role; no regression of assignments, program links, calendar, exports or historical records.
- Record screen count, action count, failure/retry, actual save acknowledgment and time on synthetic journeys. Compare before/after on same device and fixture.
- Release gates: automated build, browser journey, desktop, tablet, physical watch and offline/refresh/recovery. Actual Garmin muscle map and stable signer independently verified. No live data in test evidence.

## Delivery sequence
1. Restore green automated build after helper extraction; keep existing browser and Tablet Lab gates.
2. Implement a small HEIM prototype on production-derived branch; audit precedence/duplicates and launch guards before changing layout.
3. Apply one result-card hierarchy across training formats using actual evidence, not inferred data.
4. Refine WOD builder / coach / desktop as separate reversible changes.
5. Align watch semantics through narrow reviewed ports, not merge divergent history wholesale.
6. Run acceptance and obtain exact release authorization. No new version number until proven.
