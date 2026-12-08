# GESAMTWERK — quality programme, 2026-12-08
Candidate from verified production 8d8aaab6a85ba4106552a1114ec8981d0c4938be; production release run 48032096325. No live writes, schema changes or deployment in this round. No version bump before acceptance.
 
| Gate | Acceptance | Status |
|---|---|---|
| G01 branch consolidation | Compare exact production and watch SHAs; no blanket merge, no deletion. Keep independent candidate. | Started |
| G02 saving and recovery | Per-attempt durable receipts, compatibility with old receipts, report failed storage, network/reload, two tabs, corrected results, no duplicate. | Initial fixes and regressions, full browser test pending |
| G03 shared training semantics | Versioned fixtures of each supported format, distinguish planned, completed, partial, skipped, inferred and team results. Verify mobile/watch/PC parity. | Pending |
| G04 Garmin | Native strength on compatible devices, original FIT readback, actual Connect muscle map, one activity and independent member authorization. | Watch PR #100 isolated, physical tests pending |
| G05 training UX | Today's workout in at most two actions; one primary action, format-specific review, weight deviations and simple save. | Pending |
| G06 design | Consistent tokens, responsive screenshots, no clipping, clear focus and hierarchy. | Pending |
| G07 WOD building | Direct dose editing and validation, alternatives, intervals, partner and composite cases. | Pending |
| G08 PT | Assign, prepare, reschedule, practice and approve skill progression; actual results and history. | Pending |
| G09 PC and export | Desktop layouts, keyboard access, complete and readable workbook, actual performed sets. | Pending |
| G10 language | Shared Norwegian terminology; remove confusing duplicate labels. | Pending |
| G11 runtime | Wake-lock race fixed; measure startup, memory, battery, offline recovery. | Initial fix |
| G12 accessibility | Contrast, keyboard, touch target, scaling and real device checks. | Pending |
| G13 data and operations | Isolated role tests, restore rehearsal, verify exact deployment provenance. | Pending |
| G14 acceptance | Synthetic Wilde Koloss, Fran, strength, EMOM, mixed AMRAP and YGIG. Real hardware and users, no real data in CI. | Pending |
| G15 release | Exact candidate build, browser tests, owner-approved release order, live identity; separate signed watch package. | Blocked by acceptance |

The previous watch candidate is not a production merge: branch history diverges substantially. Keep format and muscle-map evidence explicit; a compiled CIQ app or a FIT upload does not certify native muscle-map display. Do not include production credentials, member data or personal FITs in public repository.

Initial patch: independent receipts for two attempts, legacy v1 read/clear, verify persisted draft, retry wake-lock after an in-flight visibility transition. Does not implement multi-tab locking or a multi-draft editor. Existing open old-version tabs are not covered by new receipt isolation; verify cross-tab reconciliation separately. No claim of all fifteen gates completed.
