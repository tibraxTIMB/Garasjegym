\set ON_ERROR_STOP on
SET ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.gg_watch_native_receipt('{}'); RAISE EXCEPTION 'client RPC allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM gg_watch_private.native_launch; RAISE EXCEPTION 'client table allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE service_role;
DO $test$
DECLARE m uuid:='10000000-0000-4000-8000-000000000001'; other uuid:='10000000-0000-4000-8000-000000000002'; d uuid:='50000000-0000-4000-8000-000000000099'; k text:=repeat('9',64); token text:=repeat('8',64); pid text:=repeat('7',32); h text:=repeat('6',64); ms bigint:=floor(extract(epoch from clock_timestamp())*1000); t bigint:=ms/1000; a text; p jsonb; v jsonb; req jsonb;
BEGIN
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','issuePair','key',k,'value',jsonb_build_object('memberId',m,'expires',ms+600000)));
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','consumePair','key',k,'value',jsonb_build_object('id',d,'tokenHash',token,'now',ms,'expires',ms+7776000000)));
 p:=jsonb_build_object('planId',pid,'format','Strength','wodId','30000000-0000-4000-8000-000000000002');
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','putPlan','device',d,'key',pid,'value',p));
 a:=pid||'-'||t;
 v:=jsonb_build_object('version',1,'state','launch-intent','ownerId',m,'deviceId',d,'attemptId',a,'planId',pid,'launchEpoch',t,'restSeconds',60,'workoutName','GG '||left(pid,12),'workoutDate',current_date,'plan',p);
 req:=jsonb_build_object('op','record','member',m,'device',d,'tokenHash',token,'attemptId',a,'digest',h,'receipt',v);
 IF public.gg_watch_native_receipt(req) IS DISTINCT FROM 'true'::jsonb OR public.gg_watch_native_receipt(req) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'retry failed'; END IF;
 IF public.gg_watch_native_receipt(req||jsonb_build_object('digest',repeat('5',64))) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'conflict allowed'; END IF;
 IF public.gg_watch_native_receipt(jsonb_build_object('op','load','member',m,'attemptId',a)) IS DISTINCT FROM v THEN RAISE EXCEPTION 'receipt missing'; END IF;
 IF public.gg_watch_native_receipt(jsonb_build_object('op','load','member',other,'attemptId',a)) IS NOT NULL THEN RAISE EXCEPTION 'cross owner read'; END IF;
 BEGIN PERFORM public.gg_watch_native_receipt(req||jsonb_build_object('member',other)); RAISE EXCEPTION 'cross owner allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.gg_watch_edge_query(jsonb_build_object('op','revoke','key',token));
 BEGIN PERFORM public.gg_watch_native_receipt(req); RAISE EXCEPTION 'revoked receipt allowed' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
END $test$;
RESET ROLE;
SELECT 'NATIVWERK POSTGRES RECEIPT CONTRACT PASSED' AS result;
