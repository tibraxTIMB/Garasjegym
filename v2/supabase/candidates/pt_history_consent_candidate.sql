-- Candidate only. Do not run against production before isolated role tests,
-- migration registration and explicit release approval.
begin;
create table public.pt_history_sharing (
 member_id uuid primary key references public.profiles(id) on delete cascade,
 granted_at timestamptz not null default now()
);
alter table public.pt_history_sharing enable row level security;
revoke all on public.pt_history_sharing from public, anon, authenticated;
grant select, insert, delete on public.pt_history_sharing to authenticated;
create policy pt_history_own_read on public.pt_history_sharing for select to authenticated using (member_id=(select auth.uid()));
create policy pt_history_own_grant on public.pt_history_sharing for insert to authenticated with check (member_id=(select auth.uid()) and public.is_active_user() and exists(select 1 from public.profiles p where p.id=member_id and p.role='member'));
create policy pt_history_own_revoke on public.pt_history_sharing for delete to authenticated using (member_id=(select auth.uid()));

-- Only explicitly selected fields; no workout notes, coach notes, personal
-- location, partner name or full arbitrary result payload.
create function app_private.gg_pt_history_snapshot(d jsonb) returns jsonb
language sql immutable set search_path=pg_catalog,pg_temp as $$
 select jsonb_strip_nulls(jsonb_build_object(
 'participation_verified',d->'participation_verified',
 'flow_completion_only',d->'flow_completion_only',
 'completion_status',d->'completion_status','completed',d->'completed',
 'time_cap_reached',d->'time_cap_reached','manual_entry',d->'manual_entry',
 'synchron_result',case when d->'synchron_result' is not null and d->'synchron_result'<>'null'::jsonb then true end,
 'samspel',case when d->'samspel' is not null and d->'samspel' not in ('null'::jsonb,'false'::jsonb) then true end,
 'samspel_blocks',case when jsonb_typeof(d->'samspel_blocks')='array' then case when jsonb_array_length(d->'samspel_blocks')>0 then '[true]'::jsonb else '[]'::jsonb end end,
 'personal_partner',jsonb_build_object('mode',d->'personal_partner'->'mode'),
 'wod_engine',jsonb_build_object('participation',d->'wod_engine'->'participation',
 'blocks',case when exists(select 1 from jsonb_array_elements(case when jsonb_typeof(d->'wod_engine'->'blocks')='array' then d->'wod_engine'->'blocks' else '[]'::jsonb end) b where b->'samspel' is not null and b->'samspel' not in ('null'::jsonb,'false'::jsonb)) then '[{"samspel":true}]'::jsonb else '[]'::jsonb end),
 'exercise_results',(select coalesce(jsonb_agg(jsonb_build_object(
  'exercise_name',e->'exercise_name','side_mode',e->'side_mode','is_complex',e->'is_complex','complex_family',e->'complex_family',
  'complex_steps',(select coalesce(jsonb_agg(jsonb_build_object('exercise_id',s->'exercise_id','name',s->'name','reps',s->'reps') order by n),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(e->'complex_steps')='array' then e->'complex_steps' else '[]'::jsonb end) with ordinality c(s,n)),
  'row_unit',e->'row_unit','row_value',e->'row_value','meters',e->'meters','calories',e->'calories','work_seconds',e->'work_seconds',
  'sets',(select coalesce(jsonb_agg(jsonb_build_object('set_number',s->'set_number','reps',s->'reps','load_kg',s->'load_kg','flow_status',s->'flow_status','complex_status',s->'complex_status','time_seconds',s->'time_seconds','height_cm',s->'height_cm') order by n),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(e->'sets')='array' then e->'sets' else '[]'::jsonb end) with ordinality c(s,n))
  ) order by i),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(d->'exercise_results')='array' then d->'exercise_results' else '[]'::jsonb end) with ordinality a(e,i))
 ));
$$;
revoke all on function app_private.gg_pt_history_snapshot(jsonb) from public, anon, authenticated;

create function app_private.gg_read_shared_pt_history(p_member_id uuid,p_kind text,p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,app_private,pg_temp as $$
declare v_rows jsonb; v_limit integer:=least(200,greatest(1,coalesce(p_limit,200)));
begin
 if auth.uid() is null or not public.is_active_user() or p_member_id is null or not (
  public.is_admin_or_manager() or app_private.is_pt_coach_for_member(p_member_id)
 ) then raise exception 'Ingen tilgang til kundeoppfølging.' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_member_id and p.role='member' and p.active and p.membership_status='approved') then
  raise exception 'Ingen tilgang til kundeoppfølging.' using errcode='42501';
 end if;
 if not exists(select 1 from public.pt_history_sharing h where h.member_id=p_member_id) then return jsonb_build_object('shared',false,'rows','[]'::jsonb); end if;
 if p_kind='logs' then
  select coalesce(jsonb_agg(jsonb_build_object(
   'id',l.id,'title',l.title,'format',l.format,'workout_date',l.workout_date,'created_at',l.created_at,
   'source_wod_id',l.source_wod_id,'score_rounds',l.score_rounds,'score_reps',l.score_reps,'score_time_seconds',l.score_time_seconds,
   'score_load_kg',l.score_load_kg,'score_calories',l.score_calories,'score_distance',l.score_distance,'score_unit',l.score_unit,
   'origin',case when exists(select 1 from public.pt_wod_assignments a where a.member_id=p_member_id and a.workout_log_id=l.id)
    or exists(select 1 from public.pt_program_sessions s join public.pt_programs p on p.id=s.program_id where p.client_id=p_member_id and s.workout_log_id=l.id)
    then 'pt' when l.class_live_session_id is not null then 'class' else 'self' end,
   'result_data',app_private.gg_pt_history_snapshot(l.result_data),
   'workout_exercises',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'exercise_id',e.exercise_id,'exercise_name',e.exercise_name,'sort_order',e.sort_order,
    'workout_sets',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'set_number',s.set_number,'reps',s.reps,'load_kg',s.load_kg,'height_cm',s.height_cm,'time_seconds',s.time_seconds) order by s.set_number,s.id),'[]'::jsonb) from public.workout_sets s where s.workout_exercise_id=e.id)
   ) order by e.sort_order,e.id),'[]'::jsonb) from public.workout_exercises e where e.workout_log_id=l.id)
  ) order by l.id),'[]'::jsonb) into v_rows
  from (select * from public.workout_logs where member_id=p_member_id and (p_after is null or id>p_after) order by id limit v_limit) l;
 elsif p_kind='records' then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'exercise_name',r.exercise_name,'result',r.result,'unit',r.unit,'record_date',r.record_date,'workout_log_id',r.workout_log_id) order by r.id),'[]'::jsonb) into v_rows
  from (select * from public.personal_records where member_id=p_member_id and (p_after is null or id>p_after) order by id limit v_limit) r;
 else raise exception 'Ugyldig historikktype.' using errcode='22023'; end if;
 return jsonb_build_object('shared',true,'rows',v_rows);
end $$;
revoke all on function app_private.gg_read_shared_pt_history(uuid,text,uuid,integer) from public, anon, authenticated;
grant execute on function app_private.gg_read_shared_pt_history(uuid,text,uuid,integer) to authenticated;

create function public.gg_read_shared_pt_history(p_member_id uuid,p_kind text,p_after uuid default null,p_limit integer default 200) returns jsonb
language sql stable security invoker set search_path=pg_catalog,app_private,pg_temp as $$
 select app_private.gg_read_shared_pt_history(p_member_id,p_kind,p_after,p_limit);
$$;
revoke all on function public.gg_read_shared_pt_history(uuid,text,uuid,integer) from public, anon, authenticated;
grant execute on function public.gg_read_shared_pt_history(uuid,text,uuid,integer) to authenticated;
commit;
