-- Isolated disposable fixture; exercise ownership, revision conflict, acknowledgement, revocation.
BEGIN;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.gg_watch_design_query('{}'::jsonb); RAISE EXCEPTION 'client RPC exposed' USING ERRCODE='Z0001'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
DECLARE a uuid:='10000000-0000-4000-8000-000000000001'; b uuid:='10000000-0000-4000-8000-000000000002'; d uuid:=gen_random_uuid(); token text:=repeat('e',64); cfg jsonb:='{"accent":"orange","largeTimer":true,"ring":true,"showPulse":true,"showNext":true,"showGraph":false,"highContrast":true,"pageProfile":"focus"}'; r jsonb; req jsonb;
BEGIN
 INSERT INTO gg_watch_private.devices(key,value) VALUES(token,jsonb_build_object('id',d,'memberId',a,'expires',floor(extract(epoch from clock_timestamp())*1000)+600000,'revoked',false));
 BEGIN PERFORM public.gg_watch_design_query(jsonb_build_object('op','set','member',a,'design',cfg||'{"pageProfile":"invalid"}'::jsonb,'expectedRevision',0)); RAISE EXCEPTION 'invalid profile accepted' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 r:=public.gg_watch_design_query(jsonb_build_object('op','set','member',a,'design',cfg,'expectedRevision',0));
 IF r->>'revision' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Revision creation failed'; END IF;
 BEGIN PERFORM public.gg_watch_design_query(jsonb_build_object('op','set','member',a,'design',cfg,'expectedRevision',0)); RAISE EXCEPTION 'conflict accepted' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 r:=public.gg_watch_design_query(jsonb_build_object('op','get','member',b));
 IF r->>'revision' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'Member leakage'; END IF;
 req:=jsonb_build_object('op','watch','member',a,'device',d,'tokenHash',token,'appliedRevision',0);
 r:=public.gg_watch_design_query(req);
 IF r->'design' IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Design fetch mismatch'; END IF;
 BEGIN PERFORM public.gg_watch_design_query(req||jsonb_build_object('member',b)); RAISE EXCEPTION 'cross-member accepted' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.gg_watch_design_query(req||jsonb_build_object('appliedRevision',1));
 r:=public.gg_watch_design_query(jsonb_build_object('op','get','member',a));
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'devices') x WHERE x->>'deviceId'=d::text AND x->>'appliedRevision'='1') THEN RAISE EXCEPTION 'Ack missing'; END IF;
 r:=public.gg_watch_design_query(jsonb_build_object('op','set','member',a,'device',d,'design',cfg||'{"accent":"blue"}'::jsonb,'expectedRevision',1));
 IF r->>'revision' IS DISTINCT FROM '2' OR r#>>'{design,accent}' IS DISTINCT FROM 'blue' THEN RAISE EXCEPTION 'Device override not saved'; END IF;
 r:=public.gg_watch_design_query(jsonb_build_object('op','get','member',a));
 IF r#>>'{design,accent}' IS DISTINCT FROM 'orange' THEN RAISE EXCEPTION 'Override leaked into default'; END IF;
 BEGIN PERFORM public.gg_watch_design_query(jsonb_build_object('op','get','member',b,'device',d)); RAISE EXCEPTION 'foreign device accepted' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 r:=public.gg_watch_design_query(req);
 IF r#>>'{design,accent}' IS DISTINCT FROM 'blue' THEN RAISE EXCEPTION 'Wrong effective design'; END IF;
 r:=public.gg_watch_design_query(jsonb_build_object('op','set','member',a,'design',cfg,'expectedRevision',2));
 r:=public.gg_watch_design_query(req);
 IF r->>'revision' IS DISTINCT FROM '3' OR r#>>'{design,accent}' IS DISTINCT FROM 'orange' THEN RAISE EXCEPTION 'All device reset failed'; END IF;
 UPDATE gg_watch_private.devices SET value=value||'{"revoked":true}'::jsonb WHERE key=token;
 BEGIN PERFORM public.gg_watch_design_query(req); RAISE EXCEPTION 'revoked accepted' USING ERRCODE='Z0001'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
END $$;
ROLLBACK;
