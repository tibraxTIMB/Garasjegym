-- Real SQL test in the isolated fixture only.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
INSERT INTO public.garmin_exercise_approvals VALUES ('10000000-0000-4000-8000-000000000001','9630ac24-7fd4-4327-a116-3fad31330ab0','default','row','barbellRow','21.217.0','Vektstong');
INSERT INTO public.garmin_exercise_approvals VALUES ('10000000-0000-4000-8000-000000000001','74cba308-a17e-4b85-bda1-f88f93fcbcc5','squat:thrusters','squat','thrusters','21.217.0','Vektstong / manualar');
DO $$ BEGIN
 IF (SELECT count(*) FROM public.garmin_exercise_approvals)<>2 THEN RAISE EXCEPTION 'own records missing'; END IF;
 BEGIN
  INSERT INTO public.garmin_exercise_approvals VALUES ('10000000-0000-4000-8000-000000000001','74cba308-a17e-4b85-bda1-f88f93fcbcc5','default','squat','thrusters','21.217.0','Vektstong / manualar');
  RAISE EXCEPTION 'ambiguous default accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  UPDATE public.garmin_exercise_approvals SET owner_id='10000000-0000-4000-8000-000000000002' WHERE variant_key='default';
  RAISE EXCEPTION 'owner reassignment accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE n int; BEGIN
 IF (SELECT count(*) FROM public.garmin_exercise_approvals)<>0 THEN RAISE EXCEPTION 'other owner visible'; END IF;
 UPDATE public.garmin_exercise_approvals SET fit_subtype='bentOverRowWithBarbell' WHERE variant_key='default'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'other owner update'; END IF;
 DELETE FROM public.garmin_exercise_approvals; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'other owner delete'; END IF;
 BEGIN
  INSERT INTO public.garmin_exercise_approvals VALUES ('10000000-0000-4000-8000-000000000001','74cba308-a17e-4b85-bda1-f88f93fcbcc5','squat:dumbbellThrusters','squat','dumbbellThrusters','21.217.0','Vektstong / manualar');
  RAISE EXCEPTION 'other owner insert';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
 BEGIN
  INSERT INTO public.garmin_exercise_approvals VALUES ('10000000-0000-4000-8000-000000000003','9630ac24-7fd4-4327-a116-3fad31330ab0','default','row','barbellRow','21.217.0','Vektstong');
  RAISE EXCEPTION 'inactive owner accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.garmin_exercise_approvals)<>2 THEN RAISE EXCEPTION 'unexpected mutation'; END IF;
 IF has_table_privilege('anon','public.garmin_exercise_approvals','select') THEN RAISE EXCEPTION 'anon access'; END IF;
END $$;
ROLLBACK;
