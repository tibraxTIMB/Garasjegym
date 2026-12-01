# WERKSTATT 2.0 — PC administration candidate
2026-12-01. Scope GarasjeGym only. Zero new dependencies, hosting costs or database migrations.

## Entry and access
Production target: https://tibraxtimb.github.io/Garasjegym/admin/
Until approved deployment use existing https://tibraxtimb.github.io/Garasjegym/?office=1.
Dedicated Vite HTML entry, dedicated React root and PC navigation, not the Android application shell. Uses existing Supabase Auth client/session, server is_admin RPC, approved active admin profile and local/remote active-training entry checks. No admin registration or separate credentials. Role checks on entry, identity changes, focus and periodically; fail closed on error. Ordinary users/manager/coach cannot enter; existing Android role permissions unchanged. RLS remains the actual data authorization boundary. Local signout affects the shared browser login. Admin navigation is not cached by the updated mobile service worker, and admin HTML can never replace the mobile root cache. Previously installed worker updates on reload; no production data is exported or stored by the new shell.

## W01–W15
- W01/W02 separate route and desktop shell: built.
- W03 exact count dashboard, refresh/errors and linked tasks: built.
- W04 compact member register with search/status/detail panel and existing protected invitation/access actions: built; existing mutation UI retained.
- W05 existing calendar and booking administration (week/month and related workflows): integrated.
- W06 PT Studio office mode and direct client handoff: integrated.
- W07 existing protected desktop WOD builder and library: integrated. Android engine unchanged.
- W08/W09 existing plan production, project revisions, Librarium and reviewed file exchange: integrated. No new lossless import formats claimed.
- W10 read-only reports, period filter, grouped activity, stored record entries separately labeled, individual measured results via existing PR derivation (latest 200 per member/period): built.
- W11 existing GarasjeGym coffee, inventory and maintenance: integrated. No KontorKaffe access.
- W12 system links and existing local DATABUNKER receipt/backup UI: integrated; real backup, branch protection and credential candidate remain ORDNUNGSWERK owner gates. No service-role keys, DB password or management secrets in browser. Do not claim live backup/restore verification.
- W13 Ctrl+K navigation search and compact sidebar: built. Search is module navigation, not global sensitive-record search.
- W14 dedicated fixture-only built-entry browser workflow and unit tests. Test server never accesses production; actual build uses production environment only through existing release workflow.
- W15 publish only after exact candidate checks and existing explicit release order; confirm deploy job (not just build) and site entry. Pending until verified.

The light portal shell and new member/report tables are purpose-built. Existing complex editors retain their tested dark styling inside a desktop workspace; full individual editor redesign, richer reporting, calendar drag/drop and physical PC task testing remain follow-up work. No live training timer starts through this portal; use the Android app. No deletion of earlier branch or legacy entry. 

## Desktop-only concept revision
No mobile variant. Entry requires >=1100 CSS px, chosen as initial minimum; optimize for 1440–2560 px. Narrow windows show a PC-required notice. The portal remains distinct from Android.
The production board adds a multiweek calendar, searchable published WOD source, drag/drop and click placement, session inspector, copy/move, whole-week copy into empty target, explicit plan validation and existing undo/revision/approval paths. It is a draft, not direct assignment.
Tablet Lab is an interactive in-page floating PiP, not a screenshot nor OS-level always-on-top. Persistent across module navigation; open from header, send validated WODs, plan board entries or reviewed plans; move/zoom/rotate/minimize/reset. Uses actual App, same selected UI renderer, in-memory data adapter, synthetic member and denied network CSP. No real members or results; supported synthetic actions only. Preview is a snapshot of the last sent revision, not a live two-way edit. Future tasks: optional independent OS window, automatic opt-in refresh of validated revisions, richer synthetic scenarios and physical comparison.
Full team conceptual review: prioritize PC-native multiweek programming, per-client work queue, batch edit with review, compare revisions, contextual inspectors, keyboard navigation, load/movement analysis and scoped simulation. Only board and preview are newly implemented in this pass; other advanced workflows need subsequent implementation and tests. No new production data writes or deployment.

## Desktop production tools — second pass
The 1440×900 preview browser scenario passed on the prior candidate; at 1280×800 the orientation control was outside the viewport. The PiP now reserves a larger chrome budget, has explicit width/maximum height, scrollable body and sticky control header. Retest required. The media worker test now checks the current cache version and both admin path exclusions in addition to preserving the existing media rules.
Plan board multi-select uses explicit mode or Ctrl/Meta clicks; all visible rows can be selected. Batch copy/move by week offset, planned minutes and removal are draft-only. Preview shows counts and time delta; execution uses the reviewed row-array identity and is one undo step. Validation is atomic with existing 7 sessions/week and 364 total limits. Planned minutes do not change the source WOD timer. Revision comparison is an exact multiset of planning rows; it identifies before/after values, not inferred identity. Existing local revision archive and restore protections remain.
Automated tests extended for batch invariants and reviewed copy/undo through the real browser. Pending exact candidate results. No production merge, deploy or database writes.

## D06 — PT working desk
Separate desktop queue across approved member accounts. Read-only queries over existing profiles, client assignments, active non-archived programs, overdue explicit WOD due dates, dated incomplete plan sessions, new intakes, submitted check-ins, open service requests and upcoming planned/published client-linked PT appointments. Client roster includes active coaching links or active programs; it does not label every member a PT client. Calendar window is seven Oslo calendar days including today. Past plan dates require review; no inference of missed attendance, motivation or health. Search/filter, exact counts, incomplete-source warning and context inspector. Existing PT Studio handles all mutations; exact member/tab or service-request focus is passed to the existing protected flow. No new schema, data changes, credentials or permissions. Unit and synthetic browser tests added. Previous generic checks passed; remaining PC test failure concerned ambiguous accessible bulk-operation selector, now explicitly labelled. Latest complete candidate must pass both suites before release.
