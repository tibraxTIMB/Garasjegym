-- Review-only candidate. Do not apply to production until isolated rehearsal, backup and review pass.
BEGIN;
DO $baseline$ BEGIN
 IF md5(pg_get_functiondef('public.gg_watch_edge_query(jsonb)'::regprocedure)) IS DISTINCT FROM '65906bb52857c679e7729cdc878abb8f' THEN RAISE EXCEPTION 'Baseline changed: gg_watch_edge_query'; END IF;
 IF md5(pg_get_functiondef('public.gg_watch_identity_query(jsonb)'::regprocedure)) IS DISTINCT FROM 'de1f393e3e4e95fe4776495fbba5bf32' THEN RAISE EXCEPTION 'Baseline changed: gg_watch_identity_query'; END IF;
 IF md5(pg_get_functiondef('public.gg_watch_pairing_query(jsonb)'::regprocedure)) IS DISTINCT FROM '82f66c3d079a98b5b8fb8cf0bac22af5' THEN RAISE EXCEPTION 'Baseline changed: gg_watch_pairing_query'; END IF;
END $baseline$;
CREATE OR REPLACE FUNCTION public.gg_watch_pairing_query(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE op text:=p_request->>'op'; k text:=p_request->>'key'; c text:=p_request->>'claimKey'; d uuid:=(p_request->>'device')::uuid; m uuid:=(p_request->>'member')::uuid; ch gg_watch_private.challenges%ROWTYPE; ph text:=p_request->>'physicalHash'; replacement uuid:=(p_request->>'replaceDeviceId')::uuid; existing gg_watch_private.devices%ROWTYPE; chosen uuid; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF ph IS NOT NULL AND ph !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid physical identity'; END IF;
 IF op IN ('start','pending') AND (k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid key'; END IF;
 IF op IN ('start','claim') AND (c IS NULL OR c !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid claim'; END IF;
 CASE op
 WHEN 'start' THEN
  IF d IS NULL THEN RAISE EXCEPTION 'Invalid device'; END IF;
  -- Bound anonymous outstanding requests; serialize the cap and expiry cleanup.
  PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-challenge-start',0));
  DELETE FROM gg_watch_private.challenges WHERE expires_at<=clock_timestamp();
  IF (SELECT count(*) FROM gg_watch_private.challenges)>=64 THEN RETURN 'false'::jsonb; END IF;
  INSERT INTO gg_watch_private.challenges(key,claim_key,device,expires_at,physical_hash) VALUES(k,c,d,clock_timestamp()+interval '10 minutes',ph) ON CONFLICT DO NOTHING;
  RETURN to_jsonb(FOUND);
 WHEN 'pending' THEN
  RETURN to_jsonb(EXISTS(SELECT 1 FROM gg_watch_private.challenges WHERE key=k AND expires_at>clock_timestamp() AND member_id IS NULL));
 WHEN 'claim' THEN
  IF NOT gg_watch_private.active(m) THEN RETURN 'false'::jsonb; END IF;
  -- Serialize identity changes for this member. The display code still must be claimed by an authenticated member.
  PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-member:'||m::text,0));
  SELECT * INTO ch FROM gg_watch_private.challenges WHERE claim_key=c AND expires_at>clock_timestamp() AND member_id IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'false'::jsonb; END IF;
  IF ch.physical_hash IS NOT NULL THEN
   SELECT * INTO existing FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND value->>'physicalHash'=ch.physical_hash FOR UPDATE;
  END IF;
  IF replacement IS NOT NULL THEN
   IF existing.key IS NOT NULL AND existing.value->>'id'<>replacement::text THEN RETURN 'false'::jsonb; END IF;
   IF ch.physical_hash IS NULL THEN RETURN 'false'::jsonb; END IF;
   SELECT * INTO existing FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND value->>'id'=replacement::text FOR UPDATE;
   IF NOT FOUND OR (existing.value->>'physicalHash' IS NOT NULL AND existing.value->>'physicalHash'<>ch.physical_hash) THEN RETURN 'false'::jsonb; END IF;
  END IF;
  chosen:=coalesce((existing.value->>'id')::uuid,ch.device);
  IF EXISTS(SELECT 1 FROM gg_watch_private.devices x WHERE x.value->>'memberId'=m::text AND x.value->>'id'<>chosen::text AND NOT coalesce((x.value->>'revoked')::boolean,false) AND (x.value->>'expires')::bigint>ms AND coalesce((x.value->>'lastSeen')::bigint,0)>ms-120000) OR EXISTS(SELECT 1 FROM gg_watch_private.dualwerk w WHERE w.owner=m AND w.value->>'deviceId'<>chosen::text AND coalesce(w.value#>>'{snapshot,state}','') NOT IN ('finished','completed','interrupted','detached','saved','discarded','closed') AND coalesce((w.value->>'receivedAt')::bigint,0)>ms-120000) OR EXISTS(SELECT 1 FROM gg_watch_private.attempts a JOIN gg_watch_private.devices x ON a.device=(x.value->>'id')::uuid WHERE x.value->>'memberId'=m::text AND x.value->>'id'<>chosen::text AND NOT coalesce((x.value->>'revoked')::boolean,false) AND a.log_id IS NULL) THEN RETURN 'false'::jsonb; END IF;
  UPDATE gg_watch_private.devices SET value=(value-'primary')||'{"revoked":true}'::jsonb WHERE value->>'memberId'=m::text AND value->>'id'<>chosen::text AND (NOT coalesce((value->>'revoked')::boolean,false) OR value->>'primary'='true');
  UPDATE gg_watch_private.challenges SET member_id=m WHERE key=ch.key;
  IF existing.key IS NOT NULL THEN
   -- Keep logical device ID, name, primary flag, settings, plans and attempt identities.
   -- The old bearer token stops working; a physical identifier alone never authorizes anything.
   UPDATE gg_watch_private.devices SET key=ch.key,value=existing.value||jsonb_build_object('tokenHash',ch.key,'physicalHash',ch.physical_hash,'expires',ms+7776000000,'revoked',false,'primary',true) WHERE key=existing.key;
  ELSE
   INSERT INTO gg_watch_private.devices(key,value) VALUES(ch.key,jsonb_strip_nulls(jsonb_build_object('id',ch.device,'memberId',m,'tokenHash',ch.key,'physicalHash',ch.physical_hash,'now',ms,'expires',ms+7776000000,'revoked',false,'primary',true)));
  END IF;
  RETURN 'true'::jsonb;
 ELSE RAISE EXCEPTION 'Unknown operation';
 END CASE;
END $function$;

CREATE OR REPLACE FUNCTION public.gg_watch_identity_query(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE op text:=p_request->>'op'; m uuid:=(p_request->>'member')::uuid; d uuid:=(p_request->>'device')::uuid; k text:=p_request->>'tokenHash'; ph text:=p_request->>'physicalHash'; label_value text:=btrim(p_request->>'name'); row_value jsonb; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' OR m IS NULL OR d IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-member:'||m::text,0));
 SELECT value INTO row_value FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND value->>'id'=d::text FOR UPDATE;
 IF NOT FOUND THEN RETURN 'false'::jsonb; END IF;
 IF op='identify' THEN
  IF k IS NULL OR k !~ '^[a-f0-9]{64}$' OR row_value->>'tokenHash'<>k OR coalesce((row_value->>'revoked')::boolean,false) OR (row_value->>'expires')::bigint<=ms OR ph IS NULL OR ph !~ '^[a-f0-9]{64}$' THEN RETURN 'false'::jsonb; END IF;
  IF row_value->>'physicalHash' IS NOT NULL THEN RETURN to_jsonb(row_value->>'physicalHash'=ph); END IF;
  IF EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND value->>'physicalHash'=ph) THEN RETURN 'false'::jsonb; END IF;
  UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('physicalHash',ph) WHERE key=k AND value->>'memberId'=m::text AND value->>'id'=d::text;
  RETURN to_jsonb(FOUND);
 ELSIF op='rename' THEN
  IF label_value IS NULL OR char_length(label_value) NOT BETWEEN 1 AND 40 OR label_value ~ '[[:cntrl:]]' THEN RETURN 'false'::jsonb; END IF;
  UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('name',label_value) WHERE value->>'memberId'=m::text AND value->>'id'=d::text;
  RETURN to_jsonb(FOUND);
 ELSIF op='primary' THEN
  IF coalesce((row_value->>'revoked')::boolean,false) OR (row_value->>'expires')::bigint<=ms THEN RETURN 'false'::jsonb; END IF;
  IF coalesce((row_value->>'lastSeen')::bigint,0)<=ms-120000 THEN RETURN 'false'::jsonb; END IF;
  IF EXISTS(SELECT 1 FROM gg_watch_private.devices x WHERE x.value->>'memberId'=m::text AND x.value->>'id'<>d::text AND NOT coalesce((x.value->>'revoked')::boolean,false) AND (x.value->>'expires')::bigint>ms AND coalesce((x.value->>'lastSeen')::bigint,0)>ms-120000) OR EXISTS(SELECT 1 FROM gg_watch_private.dualwerk w WHERE w.owner=m AND w.value->>'deviceId'<>d::text AND coalesce(w.value#>>'{snapshot,state}','') NOT IN ('finished','completed','interrupted','detached','saved','discarded','closed') AND coalesce((w.value->>'receivedAt')::bigint,0)>ms-120000) OR EXISTS(SELECT 1 FROM gg_watch_private.attempts a JOIN gg_watch_private.devices x ON a.device=(x.value->>'id')::uuid WHERE x.value->>'memberId'=m::text AND x.value->>'id'<>d::text AND NOT coalesce((x.value->>'revoked')::boolean,false) AND a.log_id IS NULL) THEN RETURN 'false'::jsonb; END IF;
  UPDATE gg_watch_private.devices SET value=(value-'primary')||'{"revoked":true}'::jsonb WHERE value->>'memberId'=m::text AND value->>'id'<>d::text AND (NOT coalesce((value->>'revoked')::boolean,false) OR value->>'primary'='true');
  UPDATE gg_watch_private.devices SET value=value||'{"primary":true}'::jsonb WHERE value->>'memberId'=m::text AND value->>'id'=d::text;
  RETURN to_jsonb(FOUND);
 END IF;
 RAISE EXCEPTION 'Unknown operation';
END $function$;

CREATE OR REPLACE FUNCTION public.gg_watch_edge_query(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE op text:=p_request->>'op'; k text:=p_request->>'key'; d uuid:=(p_request->>'device')::uuid; m uuid:=(p_request->>'member')::uuid;
 v jsonb:=p_request->'value'; row_value jsonb; plan_value jsonb; digest_value text:=p_request->>'digest'; log_id_value uuid;
 date_value date; assignment_value uuid; old_claims text; old_sub text; result jsonb; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF op='active' THEN RETURN to_jsonb(gg_watch_private.active(m)); END IF;
 IF op='session' THEN RETURN to_jsonb(gg_watch_private.session_active(m,(p_request->>'session')::uuid)); END IF;
 IF op IN ('issuePair','consumePair','findDevice','revoke') AND (k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid key'; END IF;
 CASE op
 WHEN 'issuePair' THEN
  IF v IS NULL OR v->>'memberId' IS NULL OR v->>'expires' IS NULL OR NOT gg_watch_private.active((v->>'memberId')::uuid) OR (v->>'expires')::bigint<=ms OR (v->>'expires')::bigint>ms+610000 THEN RAISE EXCEPTION 'Invalid enrollment'; END IF;
  DELETE FROM gg_watch_private.pairs WHERE (value->>'expires')::bigint<=ms;
  INSERT INTO gg_watch_private.pairs VALUES(k,v); RETURN 'true'::jsonb;
 WHEN 'consumePair' THEN
  DELETE FROM gg_watch_private.pairs WHERE key=k AND (value->>'expires')::bigint>ms RETURNING value INTO row_value;
  IF row_value IS NULL OR NOT gg_watch_private.active((row_value->>'memberId')::uuid) THEN RETURN NULL; END IF;
  IF v->>'tokenHash' IS NULL OR v->>'tokenHash' !~ '^[a-f0-9]{64}$' OR (v->>'id')::uuid IS NULL OR v->>'expires' IS NULL OR (v->>'expires')::bigint<=ms OR (v->>'expires')::bigint>ms+7776010000 THEN RAISE EXCEPTION 'Invalid device'; END IF;
  m:=(row_value->>'memberId')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-member:'||m::text,0));
  -- Old enrollment cannot silently add a second credential; use watch-initiated pairing to replace.
  IF EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RETURN NULL; END IF;
  UPDATE gg_watch_private.devices SET value=(value-'primary')||'{"revoked":true}'::jsonb WHERE value->>'memberId'=m::text;
  v:=v||jsonb_build_object('memberId',m::text,'revoked',false,'primary',true);
  INSERT INTO gg_watch_private.devices VALUES(v->>'tokenHash',v); RETURN v;
 WHEN 'findDevice' THEN SELECT value INTO result FROM gg_watch_private.devices WHERE key=k; RETURN result;
 WHEN 'revoke' THEN UPDATE gg_watch_private.devices SET value=value||'{"revoked":true}'::jsonb WHERE key=k; RETURN 'true'::jsonb;
 WHEN 'devices' THEN
  IF NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Inactive'; END IF;
  SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO result FROM (SELECT value FROM gg_watch_private.devices WHERE value->>'memberId'=m::text ORDER BY (value->>'now')::bigint DESC LIMIT 100) q; RETURN result;
 WHEN 'memberRevoke' THEN
  IF NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Inactive'; END IF;
  UPDATE gg_watch_private.devices SET value=value||'{"revoked":true}'::jsonb WHERE value->>'memberId'=m::text AND value->>'id'=d::text;
  RETURN to_jsonb(FOUND);
 ELSE NULL;
 END CASE;
 -- All remaining operations require an unrevoked, unexpired active device.
 SELECT value INTO row_value FROM gg_watch_private.devices WHERE value->>'id'=d::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms FOR UPDATE;
 IF row_value IS NULL OR NOT gg_watch_private.active((row_value->>'memberId')::uuid) THEN RAISE EXCEPTION 'Device unavailable'; END IF;
 IF op IN ('catalogue','save') AND (m IS NULL OR row_value->>'memberId'<>m::text OR row_value->>'tokenHash' IS DISTINCT FROM p_request->>'tokenHash') THEN RAISE EXCEPTION 'Device scope mismatch'; END IF;
 CASE op
 WHEN 'catalogue' THEN
  date_value:=(p_request->>'day')::date;
  old_claims:=current_setting('request.jwt.claims',true);old_sub:=current_setting('request.jwt.claim.sub',true);
  PERFORM set_config('request.jwt.claim.sub',m::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  -- Conservative subset: global daily, own active assignments, published library.
  -- No group/class plans and no other member's private WOD.
  SELECT coalesce(jsonb_agg(entry),'[]'::jsonb) INTO result FROM (
    SELECT jsonb_build_object('kind','daily','wod',to_jsonb(w),'scheduledDate',s.scheduled_date) entry
    FROM public.wod_daily_schedules s JOIN public.wods w ON w.id=s.wod_id
    WHERE s.scheduled_date=date_value AND s.target_class_id IS NULL AND s.is_published AND NOT coalesce(w.is_archived,false)
    UNION ALL
    SELECT jsonb_build_object('kind',CASE WHEN a.scheduled_date>date_value THEN 'upcoming' ELSE 'assigned' END,'wod',to_jsonb(w),'assignmentId',a.id,'scheduledDate',a.scheduled_date,'scheduledTime',to_char(a.scheduled_time,'HH24:MI'))
    FROM public.pt_wod_assignments a JOIN public.wods w ON w.id=a.wod_id
    WHERE a.member_id=m AND a.status IN ('assigned','in_progress') AND NOT coalesce(w.is_archived,false)
    UNION ALL
    SELECT jsonb_build_object('kind','library','wod',to_jsonb(w)) FROM public.wods w WHERE w.is_published AND NOT coalesce(w.is_archived,false)
  ) q;
  SET LOCAL ROLE service_role;
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  RETURN result;
 WHEN 'putPlan' THEN
  IF k IS NULL OR k !~ '^[a-f0-9]{32}$' OR length(v::text)>64000 THEN RAISE EXCEPTION 'Invalid plan'; END IF;
  INSERT INTO gg_watch_private.plans VALUES(d,k,v) ON CONFLICT(device,key) DO UPDATE SET value=excluded.value; RETURN 'true'::jsonb;
 WHEN 'getPlan' THEN SELECT value INTO result FROM gg_watch_private.plans WHERE device=d AND key=k; RETURN result;
 WHEN 'claim' THEN
  IF k IS NULL OR k !~ '^[0-9]{1,12}-[0-9]{1,9}$' OR digest_value IS NULL OR digest_value !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid attempt'; END IF;
  INSERT INTO gg_watch_private.attempts VALUES(d,k,digest_value,NULL) ON CONFLICT(device,key) DO NOTHING;
  SELECT jsonb_build_object('digest',digest,'logId',log_id) INTO result FROM gg_watch_private.attempts WHERE device=d AND key=k AND digest=digest_value; RETURN result;
 WHEN 'ack' THEN
  UPDATE gg_watch_private.attempts SET log_id=(p_request->>'logId')::uuid WHERE device=d AND key=k AND digest=digest_value AND (log_id IS NULL OR log_id=(p_request->>'logId')::uuid);
  IF NOT FOUND THEN RAISE EXCEPTION 'Conflicting acknowledgement'; END IF; RETURN 'true'::jsonb;
 WHEN 'save' THEN
  v:=p_request->'payload'; k:=p_request->>'attemptId'; assignment_value:=(p_request->>'assignmentId')::uuid;
  SELECT log_id INTO log_id_value FROM gg_watch_private.attempts WHERE device=d AND key=k AND digest=digest_value FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unclaimed attempt'; END IF;
  IF log_id_value IS NOT NULL THEN RETURN to_jsonb(log_id_value); END IF;
  SELECT value INTO plan_value FROM gg_watch_private.plans WHERE device=d AND key=p_request->>'planId';
  IF plan_value IS NULL OR plan_value->>'wodId' IS DISTINCT FROM v->>'source_wod_id' OR v#>>'{result_data,source}' IS DISTINCT FROM 'handgelenk' OR v#>>'{result_data,participation_verified}' IS DISTINCT FROM 'individual' OR v->>'class_live_session_id' IS NOT NULL THEN RAISE EXCEPTION 'Invalid result scope'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.wods w WHERE w.id=(plan_value->>'wodId')::uuid AND NOT coalesce(w.is_archived,false) AND (w.is_published OR EXISTS(SELECT 1 FROM public.pt_wod_assignments a WHERE a.member_id=m AND a.wod_id=w.id AND a.status IN ('assigned','in_progress')) OR EXISTS(SELECT 1 FROM public.wod_daily_schedules s WHERE s.wod_id=w.id AND s.target_class_id IS NULL AND s.is_published AND s.scheduled_date=(v->>'workout_date')::date))) THEN RAISE EXCEPTION 'WOD no longer authorized'; END IF;
  IF assignment_value IS NOT NULL AND (plan_value->>'assignmentId' IS DISTINCT FROM assignment_value::text OR v#>>'{result_data,completed}' IS DISTINCT FROM 'true' OR NOT EXISTS(SELECT 1 FROM public.pt_wod_assignments WHERE id=assignment_value AND member_id=m AND wod_id=(v->>'source_wod_id')::uuid AND status IN ('assigned','in_progress'))) THEN RAISE EXCEPTION 'Invalid assignment'; END IF;
  -- Trusted service-only call: bind existing atomic routine to verified device member,
  -- never to an identity supplied by the watch. Restore claims before returning.
  old_claims:=current_setting('request.jwt.claims',true);old_sub:=current_setting('request.jwt.claim.sub',true);
  PERFORM set_config('request.jwt.claim.sub',m::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  log_id_value:=public.save_workout_with_pt_links(v,assignment_value,NULL);
  SET LOCAL ROLE service_role;
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  UPDATE gg_watch_private.attempts SET log_id=log_id_value WHERE device=d AND key=k AND digest=digest_value;
  RETURN to_jsonb(log_id_value);
 ELSE RAISE EXCEPTION 'Unsupported operation';
 END CASE;
END $function$;
-- Existing privileges preserved by CREATE OR REPLACE.
COMMIT;
