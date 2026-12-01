-- Disposable fixture, never run in production.
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT USAGE ON SCHEMA auth TO authenticated,anon;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,active boolean);
CREATE TABLE public.pt_client_assignments(coach_user_id uuid,member_id uuid,status text);
CREATE TABLE public.pt_sessions(id uuid PRIMARY KEY,client_id uuid);
CREATE TABLE public.pt_bookings(session_id uuid,member_id uuid,status text);
CREATE TABLE public.notifications(id uuid PRIMARY KEY,recipient_id uuid,category text,href text,requires_ack boolean,dedupe_key text,created_at timestamptz,read_at timestamptz,acknowledged_at timestamptz,body text);
CREATE FUNCTION public.is_active_user() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active)$$;
CREATE FUNCTION public.is_admin_or_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active AND role IN ('admin','manager'))$$;
CREATE FUNCTION app_private.is_pt_coach_for_member(p_member_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$SELECT public.is_active_user() AND EXISTS(SELECT 1 FROM public.pt_client_assignments a JOIN public.profiles p ON p.id=a.member_id WHERE a.coach_user_id=auth.uid() AND a.member_id=p_member_id AND a.status='active' AND p.active AND p.role='member')$$;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.notifications TO authenticated;
CREATE POLICY own_inbox ON public.notifications FOR SELECT TO authenticated USING (recipient_id=auth.uid() AND public.is_active_user());
INSERT INTO public.profiles VALUES
('00000000-0000-4000-8000-000000000001','admin',true),
('00000000-0000-4000-8000-000000000002','member',true),
('00000000-0000-4000-8000-000000000003','member',true),
('00000000-0000-4000-8000-000000000004','member',true),
('00000000-0000-4000-8000-000000000005','manager',false),
('00000000-0000-4000-8000-000000000006','manager',true);
INSERT INTO public.pt_client_assignments VALUES ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','active');
INSERT INTO public.pt_sessions VALUES ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000002',NULL),('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004'),('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000002');
INSERT INTO public.pt_bookings VALUES ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','cancelled'),('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','cancelled');
INSERT INTO public.notifications VALUES
('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','pt','pt-studio',true,'pt-session-change:10000000-0000-4000-8000-000000000001:old','2026-11-29 10:00+00','2026-11-29 11:00+00','2026-11-29 11:00+00','old private body'),
('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','pt','pt-studio',true,'pt-session-cancel:10000000-0000-4000-8000-000000000001:new','2026-11-30 17:00+00',NULL,NULL,'new private body'),
('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','pt','pt-studio',true,'pt-session-cancel:10000000-0000-4000-8000-000000000002:new','2026-11-30 17:00+00','2026-11-30 17:05+00','2026-11-30 17:10+00','booking'),
('20000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004','pt','pt-studio',true,'pt-session-cancel:10000000-0000-4000-8000-000000000002:new','2026-11-30 17:00+00',NULL,NULL,'other customer'),
('20000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000002','general','mi-trening',true,'unrelated','2026-12-01 17:00+00',NULL,NULL,'unrelated');
