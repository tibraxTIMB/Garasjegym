# CrossFit.com · daily GG import candidate

**Disabled until documented source permission, configuration, review and production release.**
CrossFit's published terms restrict automated extraction and database reuse:
https://www.crossfit.com/terms-and-conditions
Direct website HTML retrieval is the intended source; no CrossFit API, feed, login or Dottie browser.
Do not retrieve or store automatically until explicit permission covering website extraction and
GG database use is obtained. No anti-bot bypass, alternate route, or newsletter fallback.

## Behaviour
- 05:00 Europe/Oslo daily, retries at 06:00, 07:00, 08:00 only if no terminal receipt.
- Exact date, strict source, exact catalogue name (one active match), valid workout fields.
- Separate native GG WOD for each explicitly identified RX / Intermediate / Beginner variant.
  This avoids combining variants whose exercise lists or timers differ. GG dosage slots inside
  an imported WOD are identical; select the desired named WOD. Missing variants are not invented.
- Category resides in workout_schema.library_category; DB category remains main.
- AMRAP, For Time (fixed rounds / shared rep ladders), Chipper, explicit EMOM slots and
  simple fixed-set Strength. Unsupported formats, ambiguities and unknown fields fail closed;
  no partial-day writes or fake substitutions. GG Adapted must be reviewed separately.
- kg/lb, m/km/mi/ft, cm/in, calories and seconds. Converted values round to two decimals.
- Stable UUID per date and variant. Existing records never overwritten, including staff edits.
  All valid variants inserted in one PostgREST command, conflict ignored; then terminal receipt.
  If receipt insert fails a retry is safe. No updates to local daily-WOD assignments, programs,
  classes, results, logs or profiles. Rest days are receipts, not playable workouts.
- The library has a CrossFit.com collection, source link and most recent receipt / rest archive.
- Service-side cron only; no dependence on ChatGPT/Dottie once deployed.
- Errors are generic and leave retry open; check function logs/cron history, and inspect any
  unsupported programming privately with the provider. No live source payloads in logs.

## HTML adapter
- Fetch only the public https://www.crossfit.com/workout/ page, using an identifiable
  User-Agent and no cookies or credentials. A 204/404 means not ready.
- Select the exact weekday + YYMMDD heading for Oslo's date. Never import yesterday's
  workout as today's. Only one matching heading is accepted. Decode common HTML
  entities, discard scripts/navigation and read the selected section's visible lines.
- Parse explicit AMRAP minutes, fixed-round For Time, shared For Time rep ladders,
  and simple all-movement EMOM. Rest Day creates only a receipt.
- Read explicit Intermediate/Beginner headings; same-as-RX is honored only when stated.
  Parse reps, meters/kilometers/miles/feet, calories, seconds/minutes, inline load,
  and unambiguous one-movement women/men loads. Catalogue identity stays strict.
- Do not infer coaching instructions, workouts with multiple scores, complicated
  schemes, ambiguous global loads, unsupported strength prescriptions, or GG adaptations.
  Reject the whole day rather than publishing an incomplete or unsafe WOD.
- The HTML parser is tested against invented fixture pages using the public heading
  convention. Actual HTML and site stability must be validated after authorization;
  there is no promise that every CrossFit WOD can be interpreted automatically.
- A GG Adapted version is not automatically created by this HTML reader. A coach can
  make a separate manually reviewed adaptation once the source is authorized.

## Staged activation — never run from a normal candidate push
1. Obtain written authorization explicitly covering automatic collection, storage and use
   in the private GG library; confirm permission specifically for the public website and its HTML output.
2. Review permission and deployment separately with owner. Run `node --test scripts/crossfit-import.test.mjs scripts/crossfit-html.test.mjs`
   and full existing GG regression/build/browser checks in isolated fixtures; no production test writes.
3. Review `supabase/operations/crossfit-import-install.sql` receipt-table/RLS and scheduler
   instructions. Create reviewed versioned migration in normal GG workflow; rehearse clean
   local replay / RLS, verify backup and approval. Only install schema after approval.
4. Deploy Edge Function from v2 with the normal Supabase CLI deployment workflow and
   `--no-verify-jwt` (dedicated secret required by handler). Bundle core.mjs, html.mjs and
   the imported src/lib/wodEngine.js. Verify deployment bundler resolves the shared engine.
5. Keep GG_CF_ENABLED=false until the authorized HTML adapter passes real isolated tests.
   Set GG_CF_PERMISSION_REF (private approval record
   identifier), GG_CF_CRON_SECRET (random >=32 chars; same secret in Vault), GG_CF_PUBLISH=true
   only when automatic member-visible publication has been authorized. All secrets live in
   service environment/Vault, never in Git or frontend. A preview run should use isolated database;
   a receipt is terminal, including for an unpublished import.
6. Install the cron command after confirming pg_cron, pg_net, Vault, and secret visibility
   are correctly restricted. Do not send service role key through cron. Activate only after
   permission and functional validation; verify actual run and receipt at 05:00.
7. Publish frontend separately under KLARHEIT with exact owner-approved release order.
   Verify the live app, source collection, RLS, and actual timer/log behaviour.

Pause: set GG_CF_ENABLED=false and unschedule gg-crossfit-com-daily-v1. No deletion.
