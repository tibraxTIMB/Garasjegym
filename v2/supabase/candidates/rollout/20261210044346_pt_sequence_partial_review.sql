-- Dry-run candidate only: no hosted execution.
BEGIN;
SET LOCAL lock_timeout = '3s';
DO $fingerprint_check$
BEGIN
 IF NOT EXISTS (
   SELECT FROM pg_catalog.pg_proc p
   WHERE p.oid = 'app_private.pt_flow_session_guard()'::regprocedure
   AND md5(p.prosrc) = '02b174c25c936950e2ff61a1cc0a3c30'
   AND NOT p.prosecdef
   AND p.proconfig = ARRAY['search_path=pg_catalog, public, app_private']
 ) THEN
  RAISE EXCEPTION 'PT guard definition does not match the reviewed version; no change applied';
 END IF;
END;
$fingerprint_check$;
CREATE OR REPLACE FUNCTION app_private.pt_flow_session_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'app_private'
AS $function$
declare p public.pt_programs%rowtype; coach boolean; pid uuid;
begin
 if tg_op='DELETE' then pid:=old.program_id; else pid:=new.program_id; end if;
 perform pg_advisory_xact_lock(hashtextextended('pt-flow:'||pid::text,0));
 if tg_op='DELETE' then return old; end if;
 select * into p from public.pt_programs where id=pid;
 if not found then raise exception 'PT-planen finst ikkje.'; end if;
 coach:=coalesce(auth.uid() is not null and public.is_active_user() and (public.is_admin_or_manager() or app_private.is_pt_coach_for_member(p.client_id)),false);
 if tg_op='INSERT' then
  if (new.flow_requires_approval or new.flow_approved or new.flow_override) and not coach then raise exception 'Berre ansvarleg PT kan endra opplåsing.'; end if;
  if p.flow_unlock_mode<>'open' and new.status in ('in_progress','completed') then raise exception 'Ny PT-økt må vera planlagd.'; end if;
 else
  if new.program_id is distinct from old.program_id then raise exception 'PT-økt kan ikkje bytast til ein annan plan.'; end if;
  if (new.flow_requires_approval is distinct from old.flow_requires_approval or new.flow_approved is distinct from old.flow_approved or new.flow_override is distinct from old.flow_override) and not coach then raise exception 'Berre ansvarleg PT kan endra opplåsing.'; end if;
  if new.flow_approved and not old.flow_approved and (old.status<>'completed' or not old.flow_requires_approval) then raise exception 'Berre fullført økt med krav om godkjenning kan godkjennast.'; end if;
  if p.flow_unlock_mode<>'open' and old.status in ('planned','in_progress') and new.status in ('in_progress','completed')
   and (new.status is distinct from old.status or new.workout_log_id is distinct from old.workout_log_id)
   and not public.pt_flow_can_start(old.id) then raise exception 'PT-økta er låst. Oppdater treningsplanen eller kontakt PT.'; end if;
  -- Keep the logged attempt attached, but send explicitly unfinished sequence
  -- training to the existing coach review. Only this server-side rule can
  -- raise the flag after the normal caller permissions have been checked.
  if p.flow_unlock_mode='sequence'
   and old.status in ('planned','in_progress') and new.status='completed'
   and new.workout_log_id is not null and new.workout_log_id is distinct from old.workout_log_id
   and new.session_kind not in ('rest','information')
   and exists (
    select 1 from public.workout_logs wl
    where wl.id=new.workout_log_id and wl.member_id=p.client_id
     and (new.wod_id is null or wl.source_wod_id=new.wod_id)
     and (wl.result_data->'completed'='false'::jsonb
          or wl.result_data->'time_cap_reached'='true'::jsonb
          or wl.result_data->>'completion_status' in ('aborted','incomplete','partial','time_cap'))
   ) then
   new.flow_requires_approval:=true;
   new.flow_approved:=false;
  end if;
 end if;
 return new;
end;$function$;
DO $fingerprint_check$
BEGIN
 IF NOT EXISTS (
   SELECT FROM pg_catalog.pg_proc p
   WHERE p.oid = 'app_private.pt_flow_session_guard()'::regprocedure
   AND md5(p.prosrc) = '768214e2853024d8299ae8d0909a1896'
   AND NOT p.prosecdef
   AND p.proconfig = ARRAY['search_path=pg_catalog, public, app_private']
 ) THEN
  RAISE EXCEPTION 'PT guard definition does not match the reviewed version; no change applied';
 END IF;
END;
$fingerprint_check$;
COMMIT;
