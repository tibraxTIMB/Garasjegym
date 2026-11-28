-- CI ONLY. Runs inside isolated local Supabase, never on production.
-- Exercise the installed Auth signup trigger, membership and PT registry helpers.
BEGIN;
DO $fixture$
DECLARE
 u uuid;
 n int:=0;
 admin_id uuid:='f3000000-0000-4000-8000-000000000001';
 coach_id uuid:='f3000000-0000-4000-8000-000000000002';
 client_id uuid:='f3000000-0000-4000-8000-000000000003';
 outsider_id uuid:='f3000000-0000-4000-8000-000000000004';
 pending_id uuid:='f3000000-0000-4000-8000-000000000005';
BEGIN
 FOREACH u IN ARRAY ARRAY[admin_id,coach_id,client_id,outsider_id,pending_id] LOOP
  n:=n+1;
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(u,'authenticated','authenticated','stufenwerk-ci-'||n||'@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{"display_name":"STUFENWERK CI"}'::jsonb,now(),now());
  IF u<>pending_id THEN
   UPDATE public.profiles SET role=CASE WHEN u=admin_id THEN 'admin' ELSE 'member' END,active=true,membership_status='approved' WHERE id=u;
  END IF;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',admin_id,'role','authenticated')::text,true);
 INSERT INTO public.pt_coaches(user_id,created_by) VALUES(coach_id,admin_id);
 INSERT INTO public.pt_client_assignments(member_id,coach_user_id,assigned_by) VALUES(client_id,coach_id,admin_id);
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.pt_skill_progress'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'RLS absent'; END IF;
 IF has_table_privilege('anon','public.pt_skill_progress','SELECT') OR has_table_privilege('authenticated','public.pt_skill_progress','DELETE') THEN RAISE EXCEPTION 'Excess table privileges'; END IF;
 IF has_column_privilege('authenticated','public.pt_skill_progress','member_id','UPDATE') OR has_column_privilege('authenticated','public.pt_skill_progress','assessed_at','UPDATE') THEN RAISE EXCEPTION 'Immutable columns exposed'; END IF;
END;
$fixture$;
SET LOCAL ROLE authenticated;
DO $authorization$
DECLARE
 u uuid;
 n int;
 admin_id uuid:='f3000000-0000-4000-8000-000000000001';
 coach_id uuid:='f3000000-0000-4000-8000-000000000002';
 client_id uuid:='f3000000-0000-4000-8000-000000000003';
 outsider_id uuid:='f3000000-0000-4000-8000-000000000004';
 pending_id uuid:='f3000000-0000-4000-8000-000000000005';
BEGIN
 PERFORM set_config('request.jwt.claim.sub',coach_id::text,true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',coach_id,'role','authenticated')::text,true);
 IF NOT app_private.is_pt_coach_for_member(client_id) THEN RAISE EXCEPTION 'Real PT helper did not recognize assignment'; END IF;
 INSERT INTO public.pt_skill_progress(member_id,concept_id,assessed_level,assessed_by) VALUES(client_id,'pullup',2,coach_id);
 UPDATE public.pt_skill_progress SET assessed_level=3,assessed_by=coach_id WHERE member_id=client_id AND concept_id='pullup';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'Assigned coach update missing'; END IF;
 BEGIN
  INSERT INTO public.pt_skill_progress(member_id,concept_id,assessed_level,assessed_by) VALUES(outsider_id,'pullup',1,coach_id);
  RAISE EXCEPTION 'Unassigned write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 FOREACH u IN ARRAY ARRAY[admin_id,client_id,outsider_id,pending_id] LOOP
  PERFORM set_config('request.jwt.claim.sub',u::text,true);
  PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
  SELECT count(*) INTO n FROM public.pt_skill_progress WHERE member_id=client_id;
  IF n<>(CASE WHEN u IN (admin_id,client_id) THEN 1 ELSE 0 END) THEN RAISE EXCEPTION 'Skill read access mismatch'; END IF;
  IF u<>admin_id THEN
   UPDATE public.pt_skill_progress SET assessed_level=4,assessed_by=u WHERE member_id=client_id;
   GET DIAGNOSTICS n=ROW_COUNT;
   IF n<>0 THEN RAISE EXCEPTION 'Unauthorized update accepted'; END IF;
   BEGIN
    INSERT INTO public.pt_skill_progress(member_id,concept_id,assessed_level,assessed_by) VALUES(client_id,'clean',1,u);
    RAISE EXCEPTION 'Unauthorized insert accepted';
   EXCEPTION WHEN insufficient_privilege THEN NULL;
   END;
  END IF;
 END LOOP;
END;
$authorization$;
RESET ROLE;
UPDATE public.pt_coaches SET is_active=false WHERE user_id='f3000000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
DO $revocation$
DECLARE
 coach_id uuid:='f3000000-0000-4000-8000-000000000002';
BEGIN
 PERFORM set_config('request.jwt.claim.sub',coach_id::text,true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',coach_id,'role','authenticated')::text,true);
 IF EXISTS(SELECT 1 FROM public.pt_skill_progress) THEN RAISE EXCEPTION 'Disabled coach retained access'; END IF;
END;
$revocation$;
RESET ROLE;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM public.pt_skill_progress)<>1 OR (SELECT assessed_level FROM public.pt_skill_progress)<>3 THEN RAISE EXCEPTION 'Unexpected assessment mutation'; END IF;
END;
$verify$;
ROLLBACK;
