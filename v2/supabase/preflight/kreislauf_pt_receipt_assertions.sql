-- Test public entrypoint, direct private helper, privileges and isolation.
DO $$BEGIN
 IF has_function_privilege('anon','public.get_pt_appointment_receipt(uuid,uuid)','EXECUTE') OR has_function_privilege('anon','app_private.pt_appointment_receipt(uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'anon execute'; END IF;
 IF (SELECT prosecdef FROM pg_proc WHERE oid='public.get_pt_appointment_receipt(uuid,uuid)'::regprocedure) THEN RAISE EXCEPTION 'public definer'; END IF;
END$$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $$DECLARE r record; BEGIN
 SELECT * INTO STRICT r FROM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
 IF r.event_kind<>'cancelled' OR r.acknowledged_at IS NOT NULL OR r.read_at IS NOT NULL THEN RAISE EXCEPTION 'old receipt reused'; END IF;
 IF (SELECT count(*) FROM public.notifications)<>0 THEN RAISE EXCEPTION 'inbox exposed'; END IF;
 IF EXISTS(SELECT 1 FROM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000002')) THEN RAISE EXCEPTION 'invented receipt'; END IF;
 BEGIN PERFORM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004'); RAISE EXCEPTION 'nonparticipant accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
DO $$DECLARE r record; BEGIN
 SELECT * INTO STRICT r FROM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
 IF r.acknowledged_at IS NULL THEN RAISE EXCEPTION 'historical booking missing'; END IF;
 BEGIN PERFORM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004'); RAISE EXCEPTION 'other customer accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END$$;
DO $$DECLARE actor text; BEGIN
 FOREACH actor IN ARRAY ARRAY['','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005'] LOOP
  PERFORM set_config('request.jwt.claim.sub',actor,false);
  BEGIN PERFORM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'); RAISE EXCEPTION 'unauthorized public call'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM app_private.pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'); RAISE EXCEPTION 'unauthorized private call'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',false);
DO $$BEGIN IF (SELECT count(*) FROM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'))<>1 THEN RAISE EXCEPTION 'manager missing'; END IF; END$$;
RESET ROLE;
UPDATE public.pt_client_assignments SET status='inactive';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
DO $$BEGIN BEGIN PERFORM public.get_pt_appointment_receipt('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'); RAISE EXCEPTION 'revoked coach accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END$$;
RESET ROLE;
