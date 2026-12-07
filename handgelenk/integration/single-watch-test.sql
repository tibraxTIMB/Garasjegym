\set ON_ERROR_STOP on
SET ROLE service_role;
DO $test$
DECLARE m uuid:='00000000-0000-4000-8000-000000000001'; other uuid:='00000000-0000-4000-8000-000000000002'; a uuid:='10000000-0000-4000-8000-000000000001'; b uuid:='10000000-0000-4000-8000-000000000002'; c uuid:='10000000-0000-4000-8000-000000000003'; x uuid:='10000000-0000-4000-8000-000000000004'; ms bigint:=floor(extract(epoch from clock_timestamp())*1000); r jsonb;
BEGIN
 INSERT INTO gg_watch_private.devices VALUES(repeat('a',64),jsonb_build_object('id',a,'memberId',m,'tokenHash',repeat('a',64),'primary',true,'revoked',false,'expires',ms+7776000000,'lastSeen',ms,'name','Fenix')), (repeat('b',64),jsonb_build_object('id',b,'memberId',m,'tokenHash',repeat('b',64),'revoked',false,'expires',ms+7776000000,'lastSeen',ms-300000)),(repeat('d',64),jsonb_build_object('id',x,'memberId',other,'tokenHash',repeat('d',64),'primary',true,'revoked',false,'expires',ms+7776000000,'lastSeen',ms));
 r:=public.gg_watch_identity_query(jsonb_build_object('op','primary','member',m,'device',b)); IF r IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'stale target accepted'; END IF;
 INSERT INTO gg_watch_private.attempts VALUES(b,'pending',repeat('f',64),NULL);
 r:=public.gg_watch_identity_query(jsonb_build_object('op','primary','member',m,'device',a)); IF r IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'pending result not protected'; END IF;
 UPDATE gg_watch_private.attempts SET log_id='20000000-0000-4000-8000-000000000001' WHERE device=b;
 r:=public.gg_watch_identity_query(jsonb_build_object('op','primary','member',m,'device',a)); IF r IS DISTINCT FROM 'true'::jsonb OR (SELECT count(*) FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND NOT (value->>'revoked')::boolean)<>1 THEN RAISE EXCEPTION 'cleanup failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM gg_watch_private.attempts WHERE device=b AND log_id IS NOT NULL) THEN RAISE EXCEPTION 'history removed'; END IF;
 INSERT INTO gg_watch_private.challenges VALUES(repeat('c',64),repeat('e',64),c,clock_timestamp()+interval '10 minutes',repeat('f',64),NULL);
 r:=public.gg_watch_pairing_query(jsonb_build_object('op','claim','member',m,'claimKey',repeat('e',64))); IF r IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'recent watch replaced'; END IF;
 UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('lastSeen',ms-300000) WHERE key=repeat('a',64);
 r:=public.gg_watch_pairing_query(jsonb_build_object('op','claim','member',m,'claimKey',repeat('e',64))); IF r IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'replacement failed'; END IF;
 IF (SELECT count(*) FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND NOT (value->>'revoked')::boolean)<>1 OR NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=repeat('c',64) AND value->>'primary'='true') THEN RAISE EXCEPTION 'single active invariant failed'; END IF;
 INSERT INTO gg_watch_private.challenges VALUES(repeat('9',64),repeat('8',64),'10000000-0000-4000-8000-000000000005',clock_timestamp()+interval '10 minutes',repeat('f',64),NULL);
 r:=public.gg_watch_pairing_query(jsonb_build_object('op','claim','member',m,'claimKey',repeat('8',64))); IF r IS DISTINCT FROM 'true'::jsonb OR NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=repeat('9',64) AND value->>'id'=c::text) OR EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=repeat('c',64)) THEN RAISE EXCEPTION 'same physical watch identity not preserved'; END IF;
 INSERT INTO gg_watch_private.pairs VALUES(repeat('7',64),jsonb_build_object('memberId',m,'expires',ms+600000));
 r:=public.gg_watch_edge_query(jsonb_build_object('op','consumePair','key',repeat('7',64),'value',jsonb_build_object('id','10000000-0000-4000-8000-000000000006','tokenHash',repeat('6',64),'expires',ms+7776000000))); IF r IS NOT NULL THEN RAISE EXCEPTION 'legacy duplicate allowed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE value->>'memberId'=other::text AND value->>'revoked'='false') THEN RAISE EXCEPTION 'cross account mutation'; END IF;
 RAISE NOTICE 'single-watch selection, replacement, recognition, legacy protection and account isolation passed';
END $test$;
RESET ROLE;
