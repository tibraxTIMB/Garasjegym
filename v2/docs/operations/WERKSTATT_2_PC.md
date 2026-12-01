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
