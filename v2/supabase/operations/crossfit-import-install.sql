-- REVIEWED ACTIVATION ONLY. Not a production migration or an auto-run seed.
-- After explicit owner approval, create a versioned migration from this schema,
-- rehearse with synthetic data, verify backup, and apply via normal GG process.
-- No workload, workout logs, daily WOD schedules or existing tables are changed.
begin;
create table if not exists public.gg_crossfit_import_days (
 source_date date primary key,
 source_url text not null check (source_url ~ '^https://(www\.)?crossfit\.com(/|$)'),
 status text not null check (status in ('imported','rest_day')),
 wod_count integer not null check (wod_count between 0 and 4),
 recorded_at timestamptz not null default now(),
 check ((status='rest_day' and wod_count=0) or (status='imported' and wod_count between 1 and 4))
);
alter table public.gg_crossfit_import_days enable row level security;
revoke all on public.gg_crossfit_import_days from public,anon,authenticated;
grant select on public.gg_crossfit_import_days to authenticated;
grant select,insert on public.gg_crossfit_import_days to service_role;
create policy gg_crossfit_import_member_read on public.gg_crossfit_import_days
 for select to authenticated using ((select public.is_active_user()));
commit;

-- Scheduler installation is separate; do not run before the function and
-- licensed feed are tested. Requires pg_cron + pg_net + Vault to be installed.
-- Create Vault secrets gg_crossfit_project_url and gg_crossfit_cron_secret
-- privately. The latter must match GG_CF_CRON_SECRET, be >=32 random characters.
-- The function is deployed with --no-verify-jwt and rejects all callers
-- without the dedicated high-entropy token; no service-role key travels in cron.
select cron.schedule('gg-crossfit-com-daily-v1','0 * * * *',$job$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='gg_crossfit_project_url') || '/functions/v1/garasjegym-crossfit-import',
   headers := jsonb_build_object('content-type','application/json','x-gg-crossfit-cron',(select decrypted_secret from vault.decrypted_secrets where name='gg_crossfit_cron_secret')),
   body := '{}'::jsonb,
   timeout_milliseconds := 55000
 )
 where extract(hour from now() at time zone 'Europe/Oslo') in (5,6,7,8)
   and not exists (select 1 from public.gg_crossfit_import_days where source_date=(now() at time zone 'Europe/Oslo')::date)
   and exists (select 1 from vault.decrypted_secrets where name='gg_crossfit_project_url')
   and exists (select 1 from vault.decrypted_secrets where name='gg_crossfit_cron_secret');
$job$);
-- Immediate pause: select cron.unschedule('gg-crossfit-com-daily-v1');
-- Never remove WOD rows or receipts during pause/rollback.
