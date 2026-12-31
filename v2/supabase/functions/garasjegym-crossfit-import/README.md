# CrossFit.com · daily GG import candidate

**Disabled until documented source permission, configuration, review and production release.**
CrossFit's published terms restrict automated extraction and database reuse:
https://www.crossfit.com/terms-and-conditions
No official feed/API has been established. This is an integration contract for an authorized
provider, not a claim that CrossFit already offers this endpoint. Never substitute scraping,
browser automation or copying from a newsletter when permission is missing.

## Behaviour
- 05:00 Europe/Oslo daily, retries at 06:00, 07:00, 08:00 only if no terminal receipt.
- Exact date, strict source, exact catalogue name (one active match), valid workout fields.
- Separate native GG WOD for each supplied RX / Intermediate / Beginner / GG Adapted variant.
  This avoids combining variants whose exercise lists or timers differ. GG dosage slots inside
  an imported WOD are identical; select the desired named WOD. Missing variants are not invented.
- Category resides in workout_schema.library_category; DB category remains main.
- AMRAP, For Time (fixed rounds / shared rep ladders), Chipper, explicit EMOM slots and
  simple fixed-set Strength. Unsupported formats, ambiguities and unknown fields fail closed;
  no partial-day writes or fake substitutions. GG Adapted must be explicitly prepared upstream.
- kg/lb, m/km/mi/ft, cm/in, calories and seconds. Converted values round to two decimals.
- Stable UUID per date and variant. Existing records never overwritten, including staff edits.
  All valid variants inserted in one PostgREST command, conflict ignored; then terminal receipt.
  If receipt insert fails a retry is safe. No updates to local daily-WOD assignments, programs,
  classes, results, logs or profiles. Rest days are receipts, not playable workouts.
- The library has a CrossFit.com collection, source link and most recent receipt / rest archive.
- Service-side cron only; no dependence on ChatGPT/Dottie once deployed.
- Errors are generic and leave retry open; check function logs/cron history, and inspect any
  unsupported programming privately with the provider. No live source payloads in logs.

## Authorized feed contract (synthetic example)

HTTPS GET configured URL with `date=YYYY-MM-DD`; optional bearer token from secrets.
Return application/json (max 256 KiB); 204 or 404 means not published/available yet.
A valid rest day: version=1, source="CrossFit.com", date, url, kind="rest", variants=[].

```json
{
  "version": 1,
  "source": "CrossFit.com",
  "date": "2027-01-01",
  "url": "https://www.crossfit.com/workout",
  "kind": "workout",
  "variants": [
    {
      "level": "rx",
      "title": "Synthetic example (not a CrossFit WOD)",
      "format": "AMRAP",
      "durationSeconds": 600,
      "items": [
        {"exercise": "Air Squat", "reps": 7},
        {"exercise": "Row", "distance": {"value": 300, "unit": "m"}}
      ]
    }
  ]
}
```

Variants: rx required; optional intermediate, beginner, adapted. Each has level, title,
format and items. AMRAP/EMOM require durationSeconds; EMOM requires periodSeconds and may
use per-movement slots (otherwise all intervals). For Time/Chipper require rounds, optional
timeCapSeconds, Chipper rounds=1. Strength requires sets in each movement. Any For Time
rep ladder must be supplied for all movements, same sequence, matching rounds. Exactly one
of reps/distance/calories/durationSeconds per movement. Optional common load or both
loadMen/loadWomen (kg or lb), common height or both heightMen/heightWomen (cm or in),
implementCount (1 or 2), sideMode. No unknown fields or inferred prescriptions.

## Staged activation — never run from a normal candidate push
1. Obtain written authorization explicitly covering automatic collection, storage and use
   in the private GG library; obtain a structured feed and verify its rights and output.
2. Review permission and deployment separately with owner. Run `node --test scripts/crossfit-import.test.mjs`
   and full existing GG regression/build/browser checks in isolated fixtures; no production test writes.
3. Review `supabase/operations/crossfit-import-install.sql` receipt-table/RLS and scheduler
   instructions. Create reviewed versioned migration in normal GG workflow; rehearse clean
   local replay / RLS, verify backup and approval. Only install schema after approval.
4. Deploy Edge Function from v2 with the normal Supabase CLI deployment workflow and
   `--no-verify-jwt` (dedicated secret required by handler). Bundle core.mjs and
   the imported src/lib/wodEngine.js. Verify deployment bundler resolves the shared engine.
5. Keep GG_CF_ENABLED=false until the authorized feed contract passes real isolated tests.
   Set GG_CF_FEED_URL, optional GG_CF_FEED_TOKEN, GG_CF_PERMISSION_REF (private approval record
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
