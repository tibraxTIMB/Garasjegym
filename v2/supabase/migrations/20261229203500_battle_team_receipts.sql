-- Separate the team's machine result from each athlete's confirmed floor sets.
-- Only internal callers pass a locked workout row. Never accept a client-supplied
-- recipient draft, exercise definition, free text, or athlete identity here.
create function gg_partner_private.issue_battle(w public.workout_logs, recipient uuid)
returns uuid language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare
  entry gg_partner_private.offers%rowtype;
  source public.wods%rowtype;
  schema_data jsonb; plan jsonb; floor_items jsonb; draft jsonb;
  battle jsonb:=w.result_data->'group_calorie_battle';
  athletes integer; turns integer; n integer; slot text; own integer; partners integer;
  metric text; machine_key text; scores jsonb; totals jsonb; counts jsonb;
  secs integer; team_one int; team_two int; won int;
begin
  if w.id is null or w.class_live_session_id is not null or w.member_id=recipient
    or not exists(select 1 from public.profiles p where p.id=recipient and p.active and p.membership_status='approved')
    or not exists(select 1 from public.profiles p where p.id=w.member_id and p.active and p.membership_status='approved')
  then raise exception 'Ugyldig partnar eller økt'; end if;
  select * into entry from gg_partner_private.offers where host_log_id=w.id;
  if found then
    if entry.recipient_id<>recipient or not (entry.personal_draft ? 'group_calorie_battle') then
      raise exception 'Økta er allereie delt med ein annan partnar';
    end if;
    return entry.id;
  end if;
  select * into source from public.wods where id=w.source_wod_id and is_published and not is_archived and category='main';
  if not found then raise exception 'Berre publiserte lagøkter kan delast'; end if;
  schema_data:=source.timer_settings->'workout_schema';
  plan:=schema_data->'group_calorie_battle';
  n:=(plan->>'floor_rounds_per_turn')::int;
  athletes:=(battle->>'participant_count')::int;
  secs:=(w.result_data->>'elapsed_seconds')::int;
  slot:=battle->>'own_slot';
  metric:=coalesce(plan->>'unit','cal');
  if (plan->>'version'='1' and plan->>'mode'='partner_rep_triggered' and plan->>'turns_per_team'='4'
    and n between 1 and 10 and athletes in (2,4) and (athletes=2 or jsonb_array_length(plan->'teams')=2)
    and battle->>'version'='2' and slot in ('A','B') and secs between 1 and 86400
    and metric in ('cal','m') and battle->>'unit'=metric
    and w.score_calories is null and w.score_distance is null and w.score_unit is null
    and not (w.result_data ?| array['calories','distance']) and not (battle ?| array['own_calories','own_meters'])) is not true
  then raise exception 'Ugyldig lagøkt'; end if;
  machine_key:=case when metric='m' then 'team_machine_meters' else 'team_machine_calories' end;
  scores:=battle->machine_key;
  counts:=battle->'floor_counts';
  if (jsonb_array_length(scores)=athletes and jsonb_array_length(counts)=athletes/2) is not true
    or exists(select from jsonb_array_elements(scores) a(x) where jsonb_typeof(x)<>'number' or x::text !~ '^[0-9]{1,6}$' or (x::text)::int>100000)
    or exists(select from jsonb_array_elements(counts) a(x) where jsonb_typeof(x)<>'number' or x::text !~ '^[0-9]{1,2}$' or (x::text)::int>4*n)
  then raise exception 'Ugyldige maskintal eller rundar'; end if;
  team_one:=(scores->>0)::int+(scores->>1)::int;
  totals:=jsonb_build_array(team_one);
  if athletes=4 then
    team_two:=(scores->>2)::int+(scores->>3)::int;
    totals:=totals||jsonb_build_array(team_two);
    won:=case when team_one>team_two then 1 when team_two>team_one then 2 end;
  end if;
  turns:=(counts->>0)::int;
  own:=least(n,turns)+least(n,greatest(0,turns-2*n));
  if slot='B' then own:=turns-own;end if;
  partners:=turns-own;
  if totals is distinct from battle->'team_totals' or own is distinct from (battle->>'own_floor_rounds')::int then
    raise exception 'Lagresultatet stemmer ikkje med rundane og maskinane';
  end if;
  select jsonb_agg(jsonb_build_object('exercise_id',nullif(item->>'exercise_id','')::uuid,
      'exercise_name',left(item->>'exercise_name',160),'reps',(item->>'reps')::int) order by seq)
    into floor_items from jsonb_array_elements(schema_data->'items') with ordinality t(item,seq)
    where jsonb_typeof(item->'reps')='number' and (item->>'reps')::int>0 and nullif(trim(item->>'exercise_name'),'') is not null;
  if coalesce(jsonb_array_length(floor_items),0) not between 1 and 100 then raise exception 'Manglar golvøvingar'; end if;
  draft:=jsonb_build_object('floor',floor_items,'rounds',partners,'max_rounds',2*n,
    'status',case when partners=2*n then 'completed' else 'incomplete' end,
    'group_calorie_battle',jsonb_build_object('version',2,'participant_count',athletes,'unit',metric,
      'team_index',0,'own_slot',case when slot='A' then 'B' else 'A' end,'own_floor_rounds',partners,
      'floor_counts',counts,'team_totals',totals,'winner',won,machine_key,scores,
      'completed',not exists(select from jsonb_array_elements_text(counts) a(x) where x::int<4*n)));
  insert into gg_partner_private.offers(sender_id,recipient_id,host_log_id,wod_id,title,format,workout_date,elapsed_seconds,personal_draft)
    values(w.member_id,recipient,w.id,source.id,left(source.name,120),source.format,w.workout_date,secs,draft) returning * into entry;
  insert into public.notifications(recipient_id,title,body,category,href,requires_action,dedupe_key)
    values(recipient,'Lagøkt til godkjenning',entry.title||' · Laget fekk '||team_one||case when metric='m' then ' m' else ' CAL' end
      ||'. Stadfest dine eigne golvrundar i Mi trening.','general','mi-trening',true,'partner-log:'||entry.id);
  return entry.id;
end$$;
revoke all on function gg_partner_private.issue_battle(public.workout_logs,uuid) from public,anon,authenticated;

-- Existing member approval is the only path into someone else's workout log.
create function gg_partner_private.send_battle(p_log uuid,p_recipient uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare w public.workout_logs%rowtype;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'Aktiv medlemskonto krevst'; end if;
  select * into w from public.workout_logs where id=p_log and member_id=auth.uid() for update;
  if not found then raise exception 'Ugyldig økt'; end if;
  return gg_partner_private.issue_battle(w,p_recipient);
end$$;
revoke all on function gg_partner_private.send_battle(uuid,uuid) from public,anon,authenticated;
grant execute on function gg_partner_private.send_battle(uuid,uuid) to authenticated;

create function public.save_battle_partner_offer(p_workout jsonb,p_recipient uuid)
returns uuid language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare v_log uuid;
begin
  v_log:=public.save_workout_with_pt_links(p_workout,null::uuid,null::uuid);
  perform gg_partner_private.send_battle(v_log,p_recipient);
  return v_log;
end$$;
revoke all on function public.save_battle_partner_offer(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_battle_partner_offer(jsonb,uuid) to authenticated;

-- The recipient sees the exact prescription snapshot before accepting it.
-- Only the recipient can approve actual completed rounds. Neither the sender's
-- loads, notes, PT links, nor any individual machine scores are copied.
CREATE OR REPLACE FUNCTION gg_partner_private.decide(p_offer uuid, p_accept boolean, p_personal jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare o gg_partner_private.offers%rowtype; actor uuid:=auth.uid(); v_log uuid; v_status text; v_rounds integer; v_note text;
begin
 if actor is null or not public.is_active_user() or p_accept is null then raise exception 'Aktiv medlemskonto krevst';end if;
 select * into o from gg_partner_private.offers where id=p_offer and recipient_id=actor for update;
 if not found then raise exception 'Ingen tilgang til partnarresultatet';end if;
 if o.status='accepted' then if not p_accept then raise exception 'Resultatet er allereie godkjent';end if;return o.accepted_log_id;end if;
 if o.status='declined' then if p_accept then raise exception 'Resultatet er avvist';end if;return null;end if;
 if p_accept and o.personal_draft ? 'group_calorie_battle' then
  if jsonb_typeof(p_personal) is distinct from 'object' or p_personal->'confirm_floor' is distinct from 'true'::jsonb
    or exists(select from jsonb_object_keys(p_personal) k where k not in ('status','rounds','note','confirm_floor'))
    then raise exception 'Opna økta på nytt og stadfest styrkeøvingane først';end if;
  v_rounds:=(p_personal->>'rounds')::int;
  v_status:=p_personal->>'status';
  v_note:=coalesce(p_personal->>'note','');
  if (v_rounds between 0 and (o.personal_draft->>'max_rounds')::int and v_status in ('completed','incomplete')
       and length(v_note)<=2000) is not true then raise exception 'Ugyldig individuelt resultat'; end if;
  insert into public.workout_logs(member_id,save_token,source_wod_id,title,workout_date,format,rounds,result_data,note)
    values(actor,o.id,o.wod_id,o.title,o.workout_date,o.format,greatest(1,v_rounds),
      jsonb_build_object('version',3,'format',o.format,'elapsed_seconds',o.elapsed_seconds,
        'completed',v_status='completed','completion_status',v_status,
        'group_calorie_battle',(o.personal_draft->'group_calorie_battle')||jsonb_build_object('own_floor_rounds',v_rounds)),
      concat_ws(E'\n','Lagøkt · '||v_rounds||' eigne golvrundar',nullif(v_note,''))) returning id into v_log;
  if v_rounds>0 then
    with added as (
      insert into public.workout_exercises(workout_log_id,exercise_id,exercise_name,sort_order)
      select v_log,(item->>'exercise_id')::uuid,item->>'exercise_name',seq::int
        from jsonb_array_elements(o.personal_draft->'floor') with ordinality f(item,seq)
      returning id,sort_order
    )
    insert into public.workout_sets(workout_exercise_id,set_number,reps)
      select a.id,r,(o.personal_draft->'floor'->(a.sort_order-1)->>'reps')::int
      from added a cross join generate_series(1,v_rounds) r;
  end if;
  update gg_partner_private.offers set status='accepted',accepted_log_id=v_log where id=o.id;
 elsif p_accept then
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
end$function$;

-- The only change to this invoker function is the zero-round battle exception.
CREATE OR REPLACE FUNCTION public.save_workout_atomic(p_workout jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_log_id uuid;
  v_exercise_id uuid;
  v_item jsonb;
  v_set jsonb;
  v_index integer := 0;
  v_set_index integer;
  v_title text;
  v_class_session_id uuid;
  v_save_token uuid;
begin
  if v_user_id is null or not public.is_active_user() then
    raise exception 'Aktiv medlemskonto krevst for å lagra trening.';
  end if;

  v_title := nullif(btrim(p_workout->>'title'), '');
  if v_title is null then raise exception 'Økta må ha eit namn.'; end if;

  v_save_token := nullif(p_workout->>'save_token','')::uuid;
  if v_save_token is null then raise exception 'Lagreøkta manglar tryggleiksnøkkel. Prøv igjen.'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_save_token::text, 0));
  select id into v_log_id from public.workout_logs
    where member_id=v_user_id and save_token=v_save_token;
  if v_log_id is not null then return v_log_id; end if;

  if jsonb_typeof(coalesce(p_workout->'exercises', '[]'::jsonb)) <> 'array' then
    raise exception 'Ugyldig øvingsliste.';
  end if;
  -- An athlete may finish a battle on the erg before completing a single
  -- floor round. Allow that team result without adding any placeholder sets.
  -- Stopwatch-only logging is allowed for an actual free session, never a
  -- published WOD, PT/class session, manual entry or unstarted empty draft.
  if jsonb_array_length(coalesce(p_workout->'exercises', '[]'::jsonb)) = 0
     and not (
       p_workout->>'format' in ('Fri trening', 'Stoppeklokke', 'Eigen økt')
       and nullif(p_workout->>'source_wod_id','') is null
       and nullif(p_workout->>'class_live_session_id','') is null
       and coalesce(p_workout->'result_data'->>'manual_entry','true') = 'false'
       and jsonb_typeof(coalesce(p_workout->'result_data'->'wod_ids','[]'::jsonb)) = 'array'
       and jsonb_array_length(coalesce(p_workout->'result_data'->'wod_ids','[]'::jsonb)) = 0
       and coalesce((p_workout->'result_data'->>'elapsed_seconds')::numeric,0) >= 1
     )
     and not coalesce((
       p_workout->>'format'='For Time'
       and (p_workout#>'{result_data,group_calorie_battle}') @> '{"version":2,"own_floor_rounds":0}'::jsonb
       and p_workout#>>'{result_data,group_calorie_battle,team_totals,0}' ~ '^[0-9]{1,6}$'
       and ((p_workout#>>'{result_data,elapsed_seconds}')::int>0
            or p_workout#>'{result_data,manual_entry}'='true'::jsonb)
       and exists(select from public.wods bw
         where bw.id=nullif(p_workout->>'source_wod_id','')::uuid
           and bw.timer_settings#>>'{workout_schema,group_calorie_battle,mode}'='partner_rep_triggered')
     ),false) then
    raise exception 'Legg til minst éi øving før du lagrar økta.';
  end if;

  v_class_session_id := nullif(p_workout->>'class_live_session_id','')::uuid;
  if v_class_session_id is not null and not public.is_admin_or_manager() and not exists (
    select 1 from public.class_live_sessions s
    join public.class_bookings b on b.class_id=s.class_id
    where s.id=v_class_session_id and b.member_id=v_user_id and b.status='confirmed'
  ) then
    raise exception 'Du må vera påmeld gruppetimen for å knyta resultatet til økta.';
  end if;

  insert into public.workout_logs (
    member_id,save_token,source_wod_id,class_live_session_id,title,workout_date,format,rounds,
    score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,
    score_distance,score_unit,result_data,note
  ) values (
    v_user_id,v_save_token,nullif(p_workout->>'source_wod_id','')::uuid,v_class_session_id,v_title,
    coalesce(nullif(p_workout->>'workout_date','')::date,current_date),
    coalesce(nullif(p_workout->>'format',''),'Fri trening'),
    greatest(1,coalesce(nullif(p_workout->>'rounds','')::integer,1)),
    nullif(p_workout->>'score_rounds','')::integer,nullif(p_workout->>'score_reps','')::integer,
    nullif(p_workout->>'score_time_seconds','')::numeric,nullif(p_workout->>'score_load_kg','')::numeric,
    nullif(p_workout->>'score_calories','')::numeric,nullif(p_workout->>'score_distance','')::numeric,
    nullif(p_workout->>'score_unit',''),
    case when jsonb_typeof(p_workout->'result_data')='object' then p_workout->'result_data' else '{}'::jsonb end,
    coalesce(p_workout->>'note','')
  ) returning id into v_log_id;

  for v_item in select value from jsonb_array_elements(coalesce(p_workout->'exercises','[]'::jsonb)) loop
    v_index:=v_index+1;
    if nullif(btrim(v_item->>'exercise_name'),'') is null then
      raise exception 'Øving nummer % manglar namn.',v_index;
    end if;

    insert into public.workout_exercises(workout_log_id,exercise_id,exercise_name,source_text,sort_order)
    values(v_log_id,nullif(v_item->>'exercise_id','')::uuid,btrim(v_item->>'exercise_name'),
      nullif(v_item->>'source_text',''),coalesce(nullif(v_item->>'sort_order','')::integer,v_index))
    returning id into v_exercise_id;

    v_set_index:=0;
    for v_set in select value from jsonb_array_elements(case when jsonb_typeof(v_item->'sets')='array' then v_item->'sets' else '[]'::jsonb end) loop
      v_set_index:=v_set_index+1;
      if nullif(v_set->>'reps','') is not null
        or nullif(v_set->>'load_kg','') is not null
        or nullif(v_set->>'time_text','') is not null
        or nullif(v_set->>'time_seconds','') is not null
        or nullif(v_set->>'height_cm','') is not null then
        insert into public.workout_sets(workout_exercise_id,set_number,reps,load_kg,time_text,time_seconds,height_cm)
        values(v_exercise_id,v_set_index,nullif(v_set->>'reps','')::numeric,nullif(v_set->>'load_kg','')::numeric,
          nullif(v_set->>'time_text',''),nullif(v_set->>'time_seconds','')::numeric,nullif(v_set->>'height_cm','')::numeric);
      end if;
    end loop;
  end loop;

  return v_log_id;
end;
$function$
;
