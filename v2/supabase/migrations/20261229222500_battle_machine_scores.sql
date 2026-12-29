-- The recorder owns the shared machine readings. A partner retains control
-- of their own rounds, sets, timing, notes and other personal observations.
create function gg_partner_private.battle_machine_access(p_log uuid)
returns text language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select case
  when exists(select 1 from gg_partner_private.offers o where o.accepted_log_id=w.id) then 'recipient'
  when exists(select 1 from gg_partner_private.offers o where o.host_log_id=w.id
    and o.sender_id=w.member_id and o.status in ('pending','accepted')
    and o.personal_draft ? 'group_calorie_battle') then 'shared'
  else 'owner' end
 from public.workout_logs w
 where public.is_active_user() and w.member_id=auth.uid() and w.id=p_log
   and w.result_data ? 'group_calorie_battle'
$$;
revoke all on function gg_partner_private.battle_machine_access(uuid) from public,anon,authenticated;
grant execute on function gg_partner_private.battle_machine_access(uuid) to authenticated;

create function public.battle_machine_access(p_log uuid)
returns text language sql stable security invoker set search_path=pg_catalog,pg_temp as $$
 select gg_partner_private.battle_machine_access(p_log)
$$;
revoke all on function public.battle_machine_access(uuid) from public,anon;
grant execute on function public.battle_machine_access(uuid) to authenticated;

create function gg_partner_private.correct_battle_machines(p_log uuid,p_expected timestamptz,p_scores jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 w public.workout_logs%rowtype;
 o gg_partner_private.offers%rowtype;
 b jsonb; original jsonb; delta jsonb; shared jsonb;
 n integer; metric text; machine_key text;
 first_total integer; second_total integer; totals jsonb; winner integer;
begin
 if auth.uid() is null or not public.is_active_user() then raise exception 'Aktiv medlemskonto krevst'; end if;
 select * into w from public.workout_logs where id=p_log and member_id=auth.uid() for update;
 if not found or coalesce(gg_partner_private.battle_machine_access(p_log),'') not in ('owner','shared')
 then raise exception 'Berre den som registrerte lagøkta kan endre maskintala.'; end if;
 if p_expected is null or w.updated_at is distinct from p_expected then
  raise exception 'Økta er endra. Opna henne på nytt før du rettar tala.';
 end if;
 b:=w.result_data->'group_calorie_battle';
 metric:=coalesce(b->>'unit','cal');
 if (b->>'version' in ('1','2') and b->>'participant_count' in ('2','4') and metric in ('cal','m')) is not true
 then raise exception 'Ugyldig lagøkt.'; end if;
 n:=(b->>'participant_count')::integer;
 machine_key:=case when metric='m' then 'team_machine_meters' else 'team_machine_calories' end;
 if jsonb_typeof(p_scores) is distinct from 'array' then raise exception 'Maskintala manglar.'; end if;
 if jsonb_array_length(p_scores)<>n or exists(
  select from jsonb_array_elements(p_scores) s(val)
   where jsonb_typeof(val)<>'number' or val::text !~ '^[0-9]{1,6}$' or val>'100000'::jsonb)
 then raise exception 'Bruk eit heilt tal frå 0 til 100 000 for kvar maskin.'; end if;

 -- Storage order follows the two rotations: bike/row, then row/bike.
 first_total:=(p_scores->>0)::integer+(p_scores->>1)::integer;
 totals:=jsonb_build_array(first_total);
 if n=4 then
  second_total:=(p_scores->>2)::integer+(p_scores->>3)::integer;
  totals:=totals||jsonb_build_array(second_total);
  winner:=case when first_total>second_total then 1 when second_total>first_total then 2 end;
 end if;
 delta:=jsonb_build_object(machine_key,p_scores,'team_totals',totals,'winner',winner);

 -- Serialize with partner acceptance. Only a matching, previously issued
 -- receipt can carry a change, and only the three calculated team keys move.
 select * into o from gg_partner_private.offers where host_log_id=w.id for update;
 if found and o.status in ('pending','accepted') then
  shared:=o.personal_draft->'group_calorie_battle';
  original:=jsonb_build_object('unit',metric,'participant_count',n,machine_key,b->machine_key,'team_totals',b->'team_totals');
  if o.sender_id<>w.member_id or (shared @> original) is not true
    or shared->machine_key is distinct from b->machine_key
    or shared->'team_totals' is distinct from b->'team_totals' then
   raise exception 'Lagresultata er ulike. Kontroller økta før du prøver igjen.';
  end if;
  if o.status='accepted' and o.accepted_log_id is not null then
   update public.workout_logs r set result_data=jsonb_set(r.result_data,'{group_calorie_battle}',
     (r.result_data->'group_calorie_battle')||delta)
   where r.id=o.accepted_log_id and r.member_id=o.recipient_id and r.save_token=o.id
     and r.result_data->'group_calorie_battle' @> original
     and r.result_data->'group_calorie_battle'->machine_key=b->machine_key
     and r.result_data#>'{group_calorie_battle,team_totals}'=b->'team_totals';
   if not found then raise exception 'Kunne ikkje stadfeste felles lagresultat. Ingen tal vart endra.'; end if;
  elsif o.status='pending' then
   update public.notifications set body=o.title||' · Laget fekk '||first_total||
     case when metric='m' then ' m' else ' CAL' end||'. Stadfest dine eigne golvrundar i Mi trening.'
    where recipient_id=o.recipient_id and dedupe_key='partner-log:'||o.id and status='open';
  end if;
  update gg_partner_private.offers set personal_draft=jsonb_set(o.personal_draft,'{group_calorie_battle}',shared||delta)
   where id=o.id;
 end if;
 update public.workout_logs set result_data=jsonb_set(w.result_data,'{group_calorie_battle}',b||delta)
  where id=w.id and member_id=auth.uid() returning * into strict w;
 return jsonb_build_object('id',w.id,'updated_at',w.updated_at,'result_data',w.result_data);
end$$;
revoke all on function gg_partner_private.correct_battle_machines(uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function gg_partner_private.correct_battle_machines(uuid,timestamptz,jsonb) to authenticated;

create function public.correct_battle_machines(p_log uuid,p_expected timestamptz,p_scores jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog,pg_temp as $$
 select gg_partner_private.correct_battle_machines(p_log,p_expected,p_scores)
$$;
revoke all on function public.correct_battle_machines(uuid,timestamptz,jsonb) from public,anon;
grant execute on function public.correct_battle_machines(uuid,timestamptz,jsonb) to authenticated;
