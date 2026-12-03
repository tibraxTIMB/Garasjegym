BEGIN;
SET LOCAL ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM public.gg_watch_touch_device(repeat('a',64),gen_random_uuid(),gen_random_uuid()); RAISE EXCEPTION 'contact exposed' USING ERRCODE='Z0001'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
DECLARE a uuid:='10000000-0000-4000-8000-000000000001'; b uuid:='10000000-0000-4000-8000-000000000002'; d uuid:=gen_random_uuid(); k text:=repeat('f',64); ms bigint:=floor(extract(epoch from clock_timestamp())*1000); r jsonb;
BEGIN
 INSERT INTO gg_watch_private.devices(key,value) VALUES(k,jsonb_build_object('id',d,'memberId',a,'tokenHash',k,'now',ms,'expires',ms+600000,'revoked',false));
 IF public.gg_watch_touch_device(k,d,b) OR public.gg_watch_touch_device(k,gen_random_uuid(),a) THEN RAISE EXCEPTION 'wrong scope accepted'; END IF;
 IF NOT public.gg_watch_touch_device(k,d,a) THEN RAISE EXCEPTION 'valid contact denied'; END IF;
 SELECT value INTO r FROM gg_watch_private.devices WHERE key=k;
 IF (r->>'expires')::bigint<ms+7776000000 OR (r->>'lastSeen')::bigint<ms THEN RAISE EXCEPTION 'renewal missing'; END IF;
 UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('expires',ms-1) WHERE key=k;
 IF public.gg_watch_touch_device(k,d,a) THEN RAISE EXCEPTION 'expired renewed'; END IF;
 UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('expires',ms+600000,'revoked',true) WHERE key=k;
 IF public.gg_watch_touch_device(k,d,a) THEN RAISE EXCEPTION 'revoked renewed'; END IF;
END $$;
ROLLBACK;
