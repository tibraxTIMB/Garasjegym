-- Disposable PostgreSQL only: no actual GG users or data.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,not_after timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'))::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,service_role;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,active boolean,membership_status text);
CREATE TABLE public.wods(id uuid PRIMARY KEY,name text,format text,is_archived boolean DEFAULT false,is_published boolean DEFAULT false,timer_settings jsonb);
CREATE TABLE public.wod_daily_schedules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),wod_id uuid REFERENCES wods,scheduled_date date,target_class_id uuid,is_published boolean);
CREATE TABLE public.pt_wod_assignments(id uuid PRIMARY KEY,member_id uuid REFERENCES profiles,wod_id uuid REFERENCES wods,status text,scheduled_date date,scheduled_time time,workout_log_id uuid,completed_at timestamptz);
CREATE TABLE public.workout_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid REFERENCES profiles,save_token uuid,source_wod_id uuid REFERENCES wods,class_live_session_id uuid,title text,workout_date date,format text,rounds integer,score_rounds integer,score_reps integer,score_time_seconds numeric,score_load_kg numeric,score_calories numeric,score_distance numeric,score_unit text,result_data jsonb,note text);
CREATE TABLE public.workout_exercises(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),workout_log_id uuid REFERENCES workout_logs,exercise_id uuid,exercise_name text,source_text text,sort_order integer);
CREATE TABLE public.workout_sets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),workout_exercise_id uuid REFERENCES workout_exercises,set_number integer,reps numeric,load_kg numeric,time_text text,time_seconds numeric);
CREATE TABLE public.class_live_sessions(id uuid PRIMARY KEY,class_id uuid);
CREATE TABLE public.class_bookings(class_id uuid,member_id uuid,status text);
CREATE TABLE public.pt_programs(id uuid PRIMARY KEY,client_id uuid,status text,archived_at timestamptz);
CREATE TABLE public.pt_program_sessions(id uuid PRIMARY KEY,program_id uuid,wod_id uuid,status text,workout_log_id uuid,completed_at timestamptz,archived_at timestamptz);
CREATE FUNCTION public.is_active_user() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active AND membership_status='approved') $$;
CREATE FUNCTION public.is_admin_or_manager() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON public.profiles,public.wods,public.pt_wod_assignments,public.wod_daily_schedules,public.workout_logs,public.workout_exercises,public.workout_sets,public.pt_program_sessions,public.pt_programs,public.class_live_sessions,public.class_bookings TO authenticated;
GRANT INSERT ON public.workout_logs,public.workout_exercises,public.workout_sets TO authenticated;
GRANT UPDATE ON public.workout_logs,public.pt_wod_assignments,public.pt_program_sessions TO authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pt_wod_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated USING(id=auth.uid());
CREATE POLICY own_assignment ON public.pt_wod_assignments FOR SELECT TO authenticated USING(member_id=auth.uid() AND is_active_user());
CREATE POLICY own_wod ON public.wods FOR SELECT TO authenticated USING(is_active_user() AND (is_published OR EXISTS(SELECT 1 FROM public.pt_wod_assignments a WHERE a.member_id=auth.uid() AND a.wod_id=wods.id)));
CREATE POLICY own_log ON public.workout_logs FOR SELECT TO authenticated USING(member_id=auth.uid() AND is_active_user());
CREATE POLICY own_log_insert ON public.workout_logs FOR INSERT TO authenticated WITH CHECK(member_id=auth.uid() AND is_active_user());
CREATE POLICY own_log_update ON public.workout_logs FOR UPDATE TO authenticated USING(member_id=auth.uid() AND is_active_user()) WITH CHECK(member_id=auth.uid() AND is_active_user());
CREATE POLICY own_assignment_update ON public.pt_wod_assignments FOR UPDATE TO authenticated USING(member_id=auth.uid() AND is_active_user()) WITH CHECK(member_id=auth.uid() AND is_active_user());
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_exercise ON public.workout_exercises TO authenticated USING(EXISTS(SELECT 1 FROM public.workout_logs l WHERE l.id=workout_log_id AND l.member_id=auth.uid())) WITH CHECK(EXISTS(SELECT 1 FROM public.workout_logs l WHERE l.id=workout_log_id AND l.member_id=auth.uid()));
CREATE POLICY own_set ON public.workout_sets TO authenticated USING(EXISTS(SELECT 1 FROM public.workout_exercises e WHERE e.id=workout_exercise_id)) WITH CHECK(EXISTS(SELECT 1 FROM public.workout_exercises e WHERE e.id=workout_exercise_id));
INSERT INTO public.profiles VALUES ('10000000-0000-4000-8000-000000000001',true,'approved'),('10000000-0000-4000-8000-000000000002',true,'approved'),('10000000-0000-4000-8000-000000000003',false,'approved');
INSERT INTO auth.sessions VALUES ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',null),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002',null);
INSERT INTO public.wods(id,name,format,is_published) VALUES ('30000000-0000-4000-8000-000000000001','Shared daily','AMRAP',true),('30000000-0000-4000-8000-000000000002','A private','Strength',false),('30000000-0000-4000-8000-000000000003','B private','Strength',false);
INSERT INTO public.wod_daily_schedules(wod_id,scheduled_date,target_class_id,is_published) VALUES ('30000000-0000-4000-8000-000000000001','2026-12-02',null,true);
INSERT INTO public.pt_wod_assignments(id,member_id,wod_id,status,scheduled_date,scheduled_time) VALUES ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','assigned','2026-12-03','19:00'),('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','assigned','2026-12-02','20:00');

-- Explicit executable prescriptions for the subsequent HTTP adapter contract.
UPDATE public.wods SET timer_settings='{"workout_schema":{"duration_seconds":120,"items":[{"exercise_id":"70000000-0000-4000-8000-000000000001","exercise_name":"Bench","reps":5,"load_kg":50}]}}'::jsonb WHERE id='30000000-0000-4000-8000-000000000001';
UPDATE public.wods SET timer_settings='{"workout_schema":{"items":[{"exercise_id":"70000000-0000-4000-8000-000000000001","exercise_name":"Bench","reps":5,"sets":2,"load_kg":50}]}}'::jsonb WHERE format='Strength';

-- E02 fixture exercise definitions (not actual member data).
CREATE TABLE public.exercises(id uuid PRIMARY KEY);
INSERT INTO public.exercises VALUES ('9630ac24-7fd4-4327-a116-3fad31330ab0'),('74cba308-a17e-4b85-bda1-f88f93fcbcc5');
