-- Synthetic fixture only. No production project or credentials.
BEGIN;
SET LOCAL ROLE service_role;
DO $test$
DECLARE a uuid:='10000000-0000-4000-8000-000000000001';
 b uuid:='10000000-0000-4000-8000-000000000002';
 d uuid:='51000000-0000-4000-8000-000000000001';
 nd uuid:='51000000-0000-4000-8000-000000000002';
 k text:=repeat('1',64); c text:=repeat('2',64);
 nk text:=repeat('3',64); nc text:=repeat('4',64); ph text:=repeat('5',64);
 req jsonb; device jsonb;
BEGIN
 req:=jsonb_build_object('op','start','key',k,'claimKey',c,'device',d,'physicalHash',ph);
 IF public.gg_watch_pairing_query(req) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'legacy start'; END IF;
 IF public.gg_watch_pairing_query(jsonb_build_object('op','claim','claimKey',c,'member',a)) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'legacy claim'; END IF;
 IF public.gg_watch_identity_query(jsonb_build_object('op','rename','member',a,'device',d,'name','Fixture watch')) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'rename'; END IF;
 IF public.gg_watch_identity_query(jsonb_build_object('op','primary','member',a,'device',d)) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'primary'; END IF;
 req:=jsonb_build_object('op','start','key',nk,'claimKey',nc,'device',nd,'physicalHash',ph);
 IF public.gg_watch_short_pairing_query(req) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'short start'; END IF;
 IF NOT EXISTS(SELECT 1 FROM gg_watch_private.challenges WHERE key=nk AND short_code AND expires_at>clock_timestamp()+interval '4 minutes' AND expires_at<=clock_timestamp()+interval '5 minutes') THEN RAISE EXCEPTION 'short expiry'; END IF;
 IF public.gg_watch_short_pairing_query(jsonb_build_object('op','claim','claimKey',nc,'member',a)) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'short claim'; END IF;
 SELECT value INTO device FROM gg_watch_private.devices WHERE key=nk;
 IF device->>'id' IS DISTINCT FROM d::text OR device->>'name' IS DISTINCT FROM 'Fixture watch' OR device->>'primary' IS DISTINCT FROM 'true' OR EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=k) THEN RAISE EXCEPTION 'identity or old bearer not rotated'; END IF;
 IF public.gg_watch_short_pairing_query(jsonb_build_object('op','claim','claimKey',nc,'member',a)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'replay'; END IF;
 IF public.gg_watch_short_pairing_query(jsonb_build_object('op','claim','claimKey',repeat('9',64),'member',a)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'bad claim'; END IF;
 IF (SELECT count(*) FROM gg_watch_private.short_claim_attempts WHERE member_id=a)<>3 THEN RAISE EXCEPTION 'attempt budget'; END IF;
 IF public.gg_watch_short_pairing_query(jsonb_build_object('op','claim','claimKey',repeat('8',64),'member',a)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'limit'; END IF;
 IF (SELECT count(*) FROM gg_watch_private.short_claim_attempts WHERE member_id=a)<>3 THEN RAISE EXCEPTION 'budget exceeded'; END IF;
 req:=jsonb_build_object('op','start','key',repeat('6',64),'claimKey',repeat('7',64),'device','51000000-0000-4000-8000-000000000003','physicalHash',ph);
 IF public.gg_watch_short_pairing_query(req) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'new short challenge'; END IF;
 UPDATE gg_watch_private.challenges SET expires_at=clock_timestamp()-interval '1 second' WHERE key=repeat('6',64);
 IF public.gg_watch_short_pairing_query(jsonb_build_object('op','claim','claimKey',repeat('7',64),'member',b)) IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'expired code'; END IF;
END $test$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF has_function_privilege(current_user,'public.gg_watch_short_pairing_query(jsonb)','EXECUTE') THEN RAISE EXCEPTION 'client has RPC access'; END IF;
 BEGIN PERFORM 1 FROM gg_watch_private.short_claim_attempts; RAISE EXCEPTION 'client has attempt access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
