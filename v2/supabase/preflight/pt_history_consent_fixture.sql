CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA app_private;
CREATE TABLE public.profiles(id uuid PRIMARY KEY, active boolean NOT NULL, role text NOT NULL, membership_status text NOT NULL);
CREATE TABLE public.pt_coaches(user_id uuid PRIMARY KEY, is_active boolean NOT NULL);
CREATE TABLE public.pt_client_assignments(coach_user_id uuid, member_id uuid, status text NOT NULL, PRIMARY KEY(coach_user_id,member_id));
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('fixture.uid',true),'')::uuid $$;
-- Role predicates mirror the definitions read from production on 2026-11-28.
-- Only the minimal dependency tables and auth.uid are synthetic.
CREATE FUNCTION public.is_active_user() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public', 'pg_temp' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.active=true AND p.membership_status='approved');
$$;
CREATE FUNCTION public.is_admin_or_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public', 'pg_temp' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.active=true AND p.membership_status='approved' AND p.role IN ('admin','manager'));
$$;
CREATE FUNCTION app_private.is_pt_coach_for_member(p_member_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public', 'app_private' AS $$
  SELECT auth.uid() IS NOT NULL AND public.is_active_user() AND p_member_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.pt_client_assignments a
    JOIN public.pt_coaches c ON c.user_id=a.coach_user_id AND c.is_active=true
    JOIN public.profiles cp ON cp.id=c.user_id
    JOIN public.profiles mp ON mp.id=a.member_id
    WHERE a.coach_user_id=auth.uid() AND a.member_id=p_member_id AND a.status='active'
      AND cp.active=true AND (cp.role IN ('admin','manager') OR (cp.role='member' AND cp.membership_status='approved'))
      AND mp.role='member' AND mp.active=true AND mp.membership_status='approved'
  );
$$;
REVOKE ALL ON FUNCTION public.is_active_user(),public.is_admin_or_manager(),app_private.is_pt_coach_for_member(uuid) FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA auth, app_private TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid(), public.is_active_user(), public.is_admin_or_manager(), app_private.is_pt_coach_for_member(uuid) TO authenticated;
INSERT INTO profiles VALUES
('00000000-0000-4000-8000-000000000001',true,'member','approved'),
('00000000-0000-4000-8000-000000000002',true,'member','approved'),
('00000000-0000-4000-8000-000000000003',true,'member','approved'),
('00000000-0000-4000-8000-000000000004',true,'admin','approved'),
('00000000-0000-4000-8000-000000000005',false,'member','approved'),
('00000000-0000-4000-8000-000000000006',true,'manager','approved'),
('00000000-0000-4000-8000-000000000007',true,'member','pending'),
('00000000-0000-4000-8000-000000000008',true,'member','approved'),
('00000000-0000-4000-8000-000000000009',true,'admin','pending');
INSERT INTO public.pt_coaches VALUES
('00000000-0000-4000-8000-000000000001',true),
('00000000-0000-4000-8000-000000000005',true),
('00000000-0000-4000-8000-000000000007',true),
('00000000-0000-4000-8000-000000000008',false);
INSERT INTO public.pt_client_assignments VALUES
('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','active'),
('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000002','active'),
('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000002','active'),
('00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000002','active');

-- Minimal columns used by the new candidate; no production data or network.
GRANT SELECT ON public.profiles TO authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_own_profile ON public.profiles FOR SELECT TO authenticated USING (id=auth.uid());
CREATE TABLE public.workout_logs(id uuid PRIMARY KEY,member_id uuid, title text,format text,workout_date date,created_at timestamptz,source_wod_id uuid,class_live_session_id uuid,score_rounds integer,score_reps integer,score_time_seconds numeric,score_load_kg numeric,score_calories numeric,score_distance numeric,score_unit text,result_data jsonb,note text);
CREATE TABLE public.workout_exercises(id uuid PRIMARY KEY,workout_log_id uuid,exercise_id uuid,exercise_name text,sort_order integer);
CREATE TABLE public.workout_sets(id uuid PRIMARY KEY,workout_exercise_id uuid,set_number integer,reps numeric,load_kg numeric,height_cm numeric,time_seconds numeric);
CREATE TABLE public.pt_wod_assignments(member_id uuid,workout_log_id uuid);
CREATE TABLE public.pt_programs(id uuid PRIMARY KEY,client_id uuid);
CREATE TABLE public.pt_program_sessions(program_id uuid,workout_log_id uuid);
CREATE TABLE public.personal_records(id uuid PRIMARY KEY,member_id uuid,exercise_name text,result text,unit text,record_date date,workout_log_id uuid,note text);
INSERT INTO public.workout_logs(id,member_id,title,format,workout_date,created_at,result_data,note)
SELECT ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'00000000-0000-4000-8000-000000000002','Fixture '||i,'EMOM',current_date,now(),'{"exercise_results":[{"exercise_name":"Deadlift","sets":[{"reps":5,"load_kg":50,"set_number":1}],"private_note":"secret-exercise"}],"private_note":"secret-json","personal_partner":{"name":"secret-partner"},"participation_verified":"individual"}'::jsonb,'secret-note'
FROM generate_series(1,201) i;
INSERT INTO public.workout_logs(id,member_id,title) VALUES('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','foreign');
INSERT INTO public.pt_wod_assignments VALUES('00000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001');
UPDATE public.workout_logs SET class_live_session_id='30000000-0000-4000-8000-000000000001' WHERE id='10000000-0000-4000-8000-000000000002';
INSERT INTO public.workout_exercises VALUES('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',null,'Deadlift',1);
INSERT INTO public.workout_sets VALUES('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,5,50,null,null);
INSERT INTO public.personal_records VALUES('60000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Deadlift','50','kg',current_date,null,'secret-pr');
