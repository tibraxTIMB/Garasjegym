# PT history sharing — candidate acceptance gate
Do not deploy until a reviewed migration is generated and installed-schema tests pass on an isolated database. Existing admin/manager direct table grants are unchanged; this is a consent boundary for the new PT view, not a global rewrite of legacy administrative rights.
- Anonymous denied at RPC and share table.
- Member A can grant/revoke only their own row; member B cannot grant on A's behalf.
- Assigned active coach can read A only while A has consented; unassigned/inactive coach denied. Admin/manager must still have consent at this endpoint. Verify relationship revocation and consent withdrawal between pages.
- Row IDs and categories must match actual member-owned log/assignment/program/class references; unlinked logs appear as self; test duplicate links and more than 200 logs/PR rows.
- No notes, partner name, unrelated member fields or arbitrary result payload returned; verify malicious client cannot use helper to read arbitrary member data.
- Confirm historical sparse set identities and team/partial/complex evidence on every format; benchmark and erg-attempt detailed PR intentionally not in candidate.
- Verify member toggle and PT view in synthetic browser, no consent returns no private records. No production test writes.
