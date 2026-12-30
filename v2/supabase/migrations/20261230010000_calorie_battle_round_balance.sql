-- Calorie Battle timing snapshots are numeric-only. Retain existing team
-- receipts, RLS, raw machine values and correction RPC without changing old rows.
create function gg_partner_private.validate_calorie_balance(b jsonb, counts jsonb, n integer, secs integer)
returns jsonb language plpgsql immutable security invoker set search_path=pg_catalog,pg_temp as $$
declare
  k text; r jsonb; v jsonb; team integer:=0; idx integer; previous integer;
  half integer:=2*n; boundary integer:=0; swap integer; t integer;
  phase_one_done boolean:=true;
begin
  if jsonb_typeof(b) is distinct from 'object' or
    not (b ?& array['version','reference_seconds','bike_cal_per_min','row_cal_per_min','correction_percent','rounds_per_phase','elapsed_seconds','swap_seconds','round_end_seconds'])
    or exists(select from jsonb_object_keys(b) x where x not in ('version','reference_seconds','bike_cal_per_min','row_cal_per_min','correction_percent','rounds_per_phase','elapsed_seconds','swap_seconds','round_end_seconds'))
    then raise exception 'Ugyldig poengmodell'; end if;
  foreach k in array array['version','reference_seconds','bike_cal_per_min','row_cal_per_min','correction_percent','rounds_per_phase','elapsed_seconds'] loop
    if jsonb_typeof(b->k) is distinct from 'number' or (b->>k) !~ '^[0-9]{1,4}$' then
      raise exception 'Ugyldig kalibrering'; end if;
  end loop;
  if ((b->>'version')::int=2 and (b->>'reference_seconds')::int between 30 and 1800
    and (b->>'bike_cal_per_min')::int between 1 and 60 and (b->>'row_cal_per_min')::int between 1 and 60
    and (b->>'correction_percent')::int between 100 and 200 and (b->>'rounds_per_phase')::int=half
    and (b->>'elapsed_seconds')::int=secs and secs between 0 and 7200) is not true
    then raise exception 'Ugyldig kalibrering eller tid';end if;
  if b->'swap_seconds'<>'null'::jsonb then
    if jsonb_typeof(b->'swap_seconds') is distinct from 'number' or (b->>'swap_seconds') !~ '^[0-9]{1,4}$' then
      raise exception 'Ugyldig maskinbyte'; end if;
    swap:=(b->>'swap_seconds')::int;
  end if;
  if jsonb_typeof(b->'round_end_seconds') is distinct from 'array'
    or jsonb_array_length(b->'round_end_seconds')<>jsonb_array_length(counts) then
    raise exception 'Ugyldige rundetider'; end if;
  for r in select value from jsonb_array_elements(b->'round_end_seconds') loop
    if jsonb_typeof(r) is distinct from 'array' or jsonb_array_length(r)<>(counts->>team)::int
      or jsonb_array_length(r)>2*half then raise exception 'Rundetidene samsvarar ikkje med golvrundane';end if;
    idx:=0; previous:=0;
    if jsonb_array_length(r)<half then phase_one_done:=false;end if;
    for v in select value from jsonb_array_elements(r) loop
      if jsonb_typeof(v) is distinct from 'number' or v::text !~ '^[0-9]{1,4}$' then raise exception 'Ugyldig rundetid';end if;
      t:=v::text::int;
      if t<=previous or t>secs or (idx>=half and (swap is null or t<=swap)) then raise exception 'Ugyldig rekkjefølgje på rundetidene';end if;
      if idx=half-1 then boundary:=greatest(boundary,t);end if;
      idx:=idx+1; previous:=t;
    end loop;
    team:=team+1;
  end loop;
  if swap is not null and (not phase_one_done or swap<boundary or swap>secs) then raise exception 'Ugyldig maskinbyte';end if;
  return b;
end$$;
revoke all on function gg_partner_private.validate_calorie_balance(jsonb,jsonb,integer,integer) from public,anon,authenticated;

create or replace function gg_partner_private.issue_battle(w public.workout_logs, recipient uuid)
returns uuid language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
declare
  entry gg_partner_private.offers%rowtype;
  source public.wods%rowtype;
  schema_data jsonb; plan jsonb; floor_items jsonb; draft jsonb;
  battle jsonb:=w.result_data->'group_calorie_battle';
  athletes integer; turns integer; n integer; slot text; own integer; partners integer;
  metric text; machine_key text; scores jsonb; totals jsonb; counts jsonb;
  secs integer; team_one int; team_two int; won int; balance jsonb;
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
  -- Only a validated numeric calibration/timeline is carried into the receipt.
  -- The correction remains derived from this snapshot and raw machine readings.
  if battle ? 'calorie_balance' then
    if metric<>'cal' then raise exception 'Poengmodellen gjeld berre kaloriar'; end if;
    balance:=gg_partner_private.validate_calorie_balance(battle->'calorie_balance',counts,n,secs);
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
  if balance is not null then
    draft:=jsonb_set(draft,'{group_calorie_battle,calorie_balance}',balance,true);
  end if;
  insert into gg_partner_private.offers(sender_id,recipient_id,host_log_id,wod_id,title,format,workout_date,elapsed_seconds,personal_draft)
    values(w.member_id,recipient,w.id,source.id,left(source.name,120),source.format,w.workout_date,secs,draft) returning * into entry;
  insert into public.notifications(recipient_id,title,body,category,href,requires_action,dedupe_key)
    values(recipient,'Lagøkt til godkjenning',entry.title||' · Laget fekk '||team_one||case when metric='m' then ' m' else ' CAL' end
      ||'. Stadfest dine eigne golvrundar i Mi trening.','general','mi-trening',true,'partner-log:'||entry.id);
  return entry.id;
end$$;
revoke all on function gg_partner_private.issue_battle(public.workout_logs,uuid) from public,anon,authenticated;

