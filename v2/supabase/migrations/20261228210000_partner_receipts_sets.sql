create schema if not exists gg_partner_private;
revoke all on schema gg_partner_private from public,anon,authenticated;
grant usage on schema gg_partner_private to authenticated;
create table gg_partner_private.offers(
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 host_log_id uuid not null unique references public.workout_logs(id) on delete cascade,
 wod_id uuid references public.wods(id) on delete set null,
 title text not null, format text not null, workout_date date not null,
 elapsed_seconds integer not null check(elapsed_seconds between 1 and 86400),
 personal_draft jsonb not null default '{}'::jsonb,
 status text not null default 'pending' check(status in ('pending','accepted','declined')),
 created_at timestamptz not null default now(),
 accepted_log_id uuid references public.workout_logs(id) on delete set null,
 check(sender_id<>recipient_id)
);
alter table gg_partner_private.offers enable row level security;
revoke all on gg_partner_private.offers from public,anon,authenticated;
create function gg_partner_private.members() returns table(id uuid,display_name text)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select p.id,p.display_name from public.profiles p
 where public.is_active_user() and p.active and p.membership_status='approved' and p.id<>auth.uid()
 order by p.display_name,p.id
$$;
create function gg_partner_private.send(p_log uuid,p_recipient uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_actor uuid:=auth.uid(); v_log public.workout_logs%rowtype; v_offer gg_partner_private.offers%rowtype; v_wod public.wods%rowtype; v_seconds numeric; v_totals jsonb; v_personal jsonb:='{}'::jsonb;
begin
 if v_actor is null or not public.is_active_user() or v_actor=p_recipient or not exists(select 1 from public.profiles p where p.id=p_recipient and p.active and p.membership_status='approved') then raise exception 'Ugyldig partnar';end if;
 select * into v_log from public.workout_logs where id=p_log and member_id=v_actor for update;
 if not found or v_log.class_live_session_id is not null then raise exception 'Ugyldig økt';end if;
 select * into v_wod from public.wods where id=v_log.source_wod_id and is_published and not is_archived and category='main';
 if not found or v_wod.timer_settings->'workout_schema'->'wod_engine'->>'participation' is distinct from 'partner' then raise exception 'Berre publiserte partnerøkter';end if;
 v_seconds:=nullif(v_log.result_data->>'elapsed_seconds','')::numeric;
 if v_seconds is null or v_seconds<>trunc(v_seconds) or v_seconds not between 1 and 86400 then raise exception 'Ugyldig økttid';end if;
 select * into v_offer from gg_partner_private.offers where host_log_id=p_log;
 if found then
   if v_offer.recipient_id<>p_recipient then raise exception 'Økta er allereie delt med ein annan partnar';end if;
   return v_offer.id;
 end if;
 v_totals:=v_log.result_data->'partner_station_totals';
 if v_totals->>'version'='1' and v_totals->>'elapsed_seconds'=v_seconds::integer::text and jsonb_typeof(v_totals->'participants'->'B')='object' then
   if (v_totals->'participants'->'B'->>'conditioning_seconds')::integer between 0 and v_seconds and (v_totals->>'completed_rounds')::integer between 0 and 12 and (v_totals->>'completed_turns')::integer between 0 and 24 then
    v_personal:=jsonb_build_object('conditioning_seconds',(v_totals->'participants'->'B'->>'conditioning_seconds')::integer,'rounds',(v_totals->>'completed_rounds')::integer,'status',case when (v_totals->>'completed_turns')::integer=(v_totals->>'total_turns')::integer then 'completed' else 'incomplete' end);
   end if;
 end if;
 insert into gg_partner_private.offers(sender_id,recipient_id,host_log_id,wod_id,title,format,workout_date,elapsed_seconds,personal_draft)
 values(v_actor,p_recipient,p_log,v_wod.id,left(v_wod.name,120),v_wod.format,v_log.workout_date,v_seconds::integer,v_personal)
 returning * into v_offer;
 insert into public.notifications(recipient_id,title,body,category,href,requires_action,dedupe_key)
 values(p_recipient,'Partnarøkt til godkjenning',v_offer.title||' · Kontroller ditt eige resultat i Mi trening.','general','mi-trening',true,'partner-log:'||v_offer.id);
 return v_offer.id;
end$$;
create function gg_partner_private.inbox() returns table(id uuid,title text,format text,workout_date date,elapsed_seconds integer,personal_draft jsonb)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select o.id,o.title,o.format,o.workout_date,o.elapsed_seconds,o.personal_draft from gg_partner_private.offers o
 where public.is_active_user() and o.recipient_id=auth.uid() and o.status='pending' order by o.created_at desc
$$;
create function gg_partner_private.decide(p_offer uuid,p_accept boolean,p_personal jsonb) returns uuid
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare o gg_partner_private.offers%rowtype; actor uuid:=auth.uid(); v_log uuid; v_status text; v_rounds integer; v_note text;
begin
 if actor is null or not public.is_active_user() or p_accept is null then raise exception 'Aktiv medlemskonto krevst';end if;
 select * into o from gg_partner_private.offers where id=p_offer and recipient_id=actor for update;
 if not found then raise exception 'Ingen tilgang til partnarresultatet';end if;
 if o.status='accepted' then if not p_accept then raise exception 'Resultatet er allereie godkjent';end if;return o.accepted_log_id;end if;
 if o.status='declined' then if p_accept then raise exception 'Resultatet er avvist';end if;return null;end if;
 if p_accept then
  if jsonb_typeof(p_personal) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_personal) k where k not in ('status','rounds','note')) then raise exception 'Ugyldig resultat';end if;
  v_status:=p_personal->>'status';
  v_rounds:=nullif(p_personal->>'rounds','')::integer;
  v_note:=coalesce(p_personal->>'note','');
  if v_status is null or v_status not in ('completed','incomplete') or v_rounds not between 0 and 999 or length(v_note)>2000 then raise exception 'Ugyldig individuelt resultat';end if;
  -- Only the recipient can create this receipt; no copied sets or score fields.
  insert into public.workout_logs(member_id,save_token,source_wod_id,title,workout_date,format,rounds,result_data,note)
  values(actor,o.id,o.wod_id,o.title,o.workout_date,o.format,greatest(1,coalesce(v_rounds,1)),
   jsonb_build_object('version',3,'format',o.format,'participation_verified','partner','completed',v_status='completed','completion_status',v_status,'elapsed_seconds',o.elapsed_seconds,'partner_tablet_receipt',jsonb_build_object('version',1,'offer_id',o.id,'approved',true,'pr_eligible',false,'shared_elapsed_seconds',o.elapsed_seconds,'personal_rounds',v_rounds,'conditioning_seconds',o.personal_draft->'conditioning_seconds')),
   concat_ws(E'\n','Partnarøkt · stadfesta av utøvaren',case when v_rounds is not null then 'Mine rundar: '||v_rounds end,case when o.personal_draft ? 'conditioning_seconds' then 'Kondisjon: '||(o.personal_draft->>'conditioning_seconds')||' sekund' end,nullif(v_note,''))) returning id into v_log;
  update gg_partner_private.offers set status='accepted',accepted_log_id=v_log where id=o.id;
 else update gg_partner_private.offers set status='declined' where id=o.id;end if;
 update public.notifications set status='resolved',is_read=true,resolved_at=now() where recipient_id=actor and dedupe_key='partner-log:'||o.id;
 return v_log;
end$$;
revoke all on all functions in schema gg_partner_private from public,anon,authenticated;
grant execute on function gg_partner_private.members(),gg_partner_private.send(uuid,uuid),gg_partner_private.inbox(),gg_partner_private.decide(uuid,boolean,jsonb) to authenticated;
create function public.partner_log_members() returns table(id uuid,display_name text) language sql security invoker set search_path=pg_catalog,pg_temp as $$select * from gg_partner_private.members()$$;
create function public.partner_log_inbox() returns table(id uuid,title text,format text,workout_date date,elapsed_seconds integer,personal_draft jsonb) language sql security invoker set search_path=pg_catalog,pg_temp as $$select * from gg_partner_private.inbox()$$;
create function public.partner_log_decide(p_offer uuid,p_accept boolean,p_personal jsonb) returns uuid language sql security invoker set search_path=pg_catalog,pg_temp as $$select gg_partner_private.decide(p_offer,p_accept,p_personal)$$;
create function public.save_workout_partner_offer(p_workout jsonb,p_recipient uuid) returns uuid language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare v_log uuid;
begin
 v_log:=public.save_workout_with_pt_links(p_workout,null::uuid,null::uuid);
 perform gg_partner_private.send(v_log,p_recipient);
 return v_log;
end$$;
revoke all on function public.partner_log_members(),public.partner_log_inbox(),public.partner_log_decide(uuid,boolean,jsonb),public.save_workout_partner_offer(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.partner_log_members(),public.partner_log_inbox(),public.partner_log_decide(uuid,boolean,jsonb),public.save_workout_partner_offer(jsonb,uuid) to authenticated;

create function public.gg_remove_saved_set(p_log uuid,p_set uuid,p_values jsonb,p_previous jsonb,p_index integer)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare w public.workout_logs%rowtype; e public.workout_exercises%rowtype; s public.workout_sets%rowtype;
 snapshots jsonb; target jsonb; position_index int; matches int; total int;
begin
 select * into w from public.workout_logs where id=p_log and member_id=auth.uid() and public.is_active_user() for update;
 if not found or w.result_data is distinct from p_previous or w.class_live_session_id is not null then raise exception 'Opna loggen på nytt.';end if;
 select * into e from public.workout_exercises where workout_log_id=p_log and id=(select workout_exercise_id from public.workout_sets where id=p_set) for update;
 if not found then raise exception 'Ukjend øving';end if;
 perform 1 from public.workout_sets where workout_exercise_id=e.id order by id for update;
 select * into s from public.workout_sets where id=p_set and workout_exercise_id=e.id;
 if not found or not coalesce(to_jsonb(s) @> p_values,false) then raise exception 'Settet er endra. Opna loggen på nytt.';end if;
 select count(*) into total from public.workout_sets where workout_exercise_id=e.id;
 if total<2 then raise exception 'Behald minst eitt sett';end if;
 snapshots:=w.result_data->'exercise_results';
 if snapshots is not null and snapshots <> '[]'::jsonb then
  target:=snapshots->p_index;
  if p_index is null or p_index<0 or target->>'exercise_name' is distinct from e.exercise_name or jsonb_typeof(target->'sets') is distinct from 'array' or jsonb_array_length(target->'sets')<>total then raise exception 'Kan ikkje kopla settet sikkert til loggen.';end if;
  select count(*),min(n-1) into matches,position_index from jsonb_array_elements(target->'sets') with ordinality r(x,n) where coalesce((x->>'set_number')::integer,n)=s.set_number;
  if matches<>1 then raise exception 'Uklart settnummer';end if;
  select jsonb_agg(x||jsonb_build_object('set_number',coalesce((x->>'set_number')::integer,n)) order by n) into target from jsonb_array_elements(target->'sets') with ordinality r(x,n) where n<>position_index+1;
  w.result_data:=jsonb_set(w.result_data,array['exercise_results',p_index::text,'sets'],target);
 end if;
 delete from public.workout_sets where id=s.id;
 if not found then raise exception 'Settet vart ikkje fjerna';end if;
 update public.workout_logs set result_data=w.result_data,updated_at=clock_timestamp() where id=p_log returning * into w;
 if not found then raise exception 'Kunne ikkje oppdatera loggen';end if;
 return to_jsonb(w);
end$$;
revoke all on function public.gg_remove_saved_set(uuid,uuid,jsonb,jsonb,integer) from public,anon;
grant execute on function public.gg_remove_saved_set(uuid,uuid,jsonb,jsonb,integer) to authenticated;
