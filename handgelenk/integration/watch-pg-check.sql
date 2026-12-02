-- Actual PostgreSQL RPC and RLS contract; the GG atomic routines are loaded from the existing migrations.
\set ON_ERROR_STOP on
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.pt_wod_assignments)<>1 THEN RAISE EXCEPTION 'A assignment scope'; END IF;
 IF EXISTS(SELECT 1 FROM public.wods WHERE name='B private') THEN RAISE EXCEPTION 'A leaked B WOD'; END IF;
 BEGIN PERFORM public.gg_watch_edge_query('{"op":"active"}');RAISE EXCEPTION 'client RPC allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM gg_watch_private.devices;RAISE EXCEPTION 'client private storage allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.pt_wod_assignments)<>1 OR EXISTS(SELECT 1 FROM public.wods WHERE name='A private') THEN RAISE EXCEPTION 'B scope'; END IF;
END $$;
RESET ROLE;
SET ROLE service_role;
DO $test$
DECLARE a uuid:='10000000-0000-4000-8000-000000000001'; b uuid:='10000000-0000-4000-8000-000000000002'; d uuid:='50000000-0000-4000-8000-000000000001'; sid uuid:='20000000-0000-4000-8000-000000000001'; assignment_id uuid:='40000000-0000-4000-8000-000000000001'; w uuid:='30000000-0000-4000-8000-000000000002';
 key1 text:=repeat('a',64); token text:=repeat('b',64); planid text:=repeat('c',32); digest text:=repeat('d',64); ms bigint:=floor(extract(epoch from clock_timestamp())*1000); result jsonb; req jsonb; v jsonb; log1 jsonb; log2 jsonb;
BEGIN
 IF public.gg_watch_edge_query(jsonb_build_object('op','session','member',a,'session',sid)) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'session binding'; END IF;
 IF public.gg_watch_edge_query(jsonb_build_object('op','session','member',b,'session',sid)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'session cross access'; END IF;
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','issuePair','key',key1,'value',jsonb_build_object('memberId',a,'expires',ms+600000)));
 req:=jsonb_build_object('op','consumePair','key',key1,'value',jsonb_build_object('id',d,'tokenHash',token,'now',ms,'expires',ms+7776000000));
 result:=public.gg_watch_edge_query(req);IF result->>'memberId' IS DISTINCT FROM a::text THEN RAISE EXCEPTION 'pair identity'; END IF;
 IF public.gg_watch_edge_query(req) IS NOT NULL THEN RAISE EXCEPTION 'code replay'; END IF;
 req:=jsonb_build_object('op','catalogue','member',a,'device',d,'tokenHash',token,'day','2026-12-02');
 result:=public.gg_watch_edge_query(req);
 IF jsonb_array_length(result)<>3 OR EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x#>>'{wod,name}'='B private') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->>'kind'='upcoming' AND x->>'scheduledTime'='19:00') THEN RAISE EXCEPTION 'catalogue scope or schedule'; END IF;
 BEGIN PERFORM public.gg_watch_edge_query(req||jsonb_build_object('member',b));RAISE EXCEPTION 'cross device allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','putPlan','device',d,'key',planid,'value',jsonb_build_object('wodId',w,'assignmentId',assignment_id)));
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','claim','device',d,'key','1-1','digest',digest));
 v:=jsonb_build_object('source_wod_id',w,'save_token','60000000-0000-4000-8000-000000000001','title','Test','format','Strength','workout_date','2026-12-02','result_data',jsonb_build_object('source','handgelenk','participation_verified','individual','completed',true),'exercises',jsonb_build_array(jsonb_build_object('exercise_name','Bench','sets',jsonb_build_array(jsonb_build_object('reps',5,'load_kg',50)))));
 req:=jsonb_build_object('op','save','device',d,'member',a,'tokenHash',token,'planId',planid,'attemptId','1-1','digest',digest,'payload',v,'assignmentId',assignment_id);
 log1:=public.gg_watch_edge_query(req);log2:=public.gg_watch_edge_query(req);
 IF log1 IS NULL OR log1<>log2 OR (SELECT count(*) FROM public.workout_logs WHERE member_id=a)<>1 OR NOT EXISTS(SELECT 1 FROM public.pt_wod_assignments WHERE id=assignment_id AND status='completed' AND workout_log_id=(log1#>>'{}')::uuid) THEN RAISE EXCEPTION 'atomic result/PT/idempotence'; END IF;
 IF public.gg_watch_edge_query(jsonb_build_object('op','memberRevoke','member',b,'device',d)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'cross revoke'; END IF;
 IF public.gg_watch_edge_query(jsonb_build_object('op','memberRevoke','member',a,'device',d)) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'owner revoke'; END IF;
 BEGIN PERFORM public.gg_watch_edge_query(req);RAISE EXCEPTION 'revoked save allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
END $test$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.workout_logs) THEN RAISE EXCEPTION 'B saw A log'; END IF;END $$;
RESET ROLE;
SELECT 'WATCH POSTGRES CONTRACT PASSED' AS result;
