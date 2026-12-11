# Workflow inventory and consolidation plan

20 pre-existing workflows in the production tree. Do not delete or rename until trigger references, workflow_dispatch users, required checks, and release dependencies are reconciled.

| Workflow file | Intended group | Proposed disposition |
|---|---|---|
| deploy-sturmkopf-pages.yml | Production publication | Keep explicit gate and unique deploy target |
| sturmkopf-production-candidate.yml | Production-target build only | Consolidate candidate checks only after artifact contract verified |
| sturmkopf-verify.yml | Core build and test | Compare with garasjegym-v2 |
| garasjegym-v2.yml | Core CI and database rehearsals | Keep canonical checks; extract reusable jobs |
| exportwerk-format-audit.yml | Format audit | Review coverage against WOD matrix |
| gazelle-frontdienst.yml | UI audit | Review against responsive audit |
| gazelle-isolated-validation.yml | Isolated validation | Compare to core CI |
| gazelle-ordre006-sql.yml | SQL rehearsal | Preserve until migration lineage resolved |
| gazelle-responsive-audit.yml | Responsive browser | Maintain one canonical responsive suite |
| gazelle-synchron-postgres.yml | Synchron database tests | Preserve privilege and concurrency coverage |
| leonardo-c-2500.yml | Leonardo lab | Keep isolated until reconciled |
| leonardo-c-isolated.yml | Leonardo lab | Keep isolated until reconciled |
| pt-flow-db-rehearsal.yml | PT SQL | Preserve authorization tests |
| stammordnung-isolated-restore.yml | Synthetic restore | Keep restore coverage, compare with new audit |
| stufenwerk-isolated-rehearsal.yml | Skill practice SQL | Preserve tests until final reconciliation |
| synchron-live-smoke.yml | Synchron live integration | Keep explicitly scoped, no synthetic writes to PROD |
| synchron-managed-rpc.yml | Synchron RPC checks | Preserve auth boundaries |
| wod-compatibility-matrix.yml | WOD coverage | Keep canonical format coverage |
| wod-redesign-baseline.yml | WOD UI regression | Review coverage before retiring |
| ygig-finish-diagnostic.yml | Targeted diagnostic | Retain until diagnosis accepted |

Names/classification are an initial inventory, not verified equivalence of job implementations. New ordnungswerk-audit.yml is a temporary ops-only workflow; never a production deployment trigger.
