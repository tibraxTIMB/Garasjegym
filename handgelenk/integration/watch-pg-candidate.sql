-- REVIEW CANDIDATE ONLY. Apply to isolated fixture first. New names only.
-- service_role is the trusted edge server; no credential/hash exposed to browser.
BEGIN;
CREATE SCHEMA gg_watch_private;
REVOKE ALL ON SCHEMA gg_watch_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA gg_watch_private TO service_role;
CREATE TABLE gg_watch_private.pairs(key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE gg_watch_private.devices(key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE gg_watch_private.plans(device uuid NOT NULL,key text NOT NULL,value jsonb NOT NULL,PRIMARY KEY(device,key));
CREATE TABLE gg_watch_private.attempts(device uuid NOT NULL,key text NOT NULL,digest text NOT NULL,log_id uuid,PRIMARY KEY(device,key));
ALTER TABLE gg_watch_private.pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE gg_watch_private.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE gg_watch_private.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE gg_watch_private.attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA gg_watch_private FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA gg_watch_private TO service_role;
CREATE POLICY watch_service_pairs ON gg_watch_private.pairs TO service_role USING(true) WITH CHECK(true);
CREATE POLICY watch_service_devices ON gg_watch_private.devices TO service_role USING(true) WITH CHECK(true);
CREATE POLICY watch_service_plans ON gg_watch_private.plans TO service_role USING(true) WITH CHECK(true);
CREATE POLICY watch_service_attempts ON gg_watch_private.attempts TO service_role USING(true) WITH CHECK(true);
CREATE INDEX watch_devices_member_idx ON gg_watch_private.devices ((value->>'memberId'));
CREATE UNIQUE INDEX watch_devices_id_idx ON gg_watch_private.devices ((value->>'id'));
CREATE FUNCTION gg_watch_private.active(m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=m AND active AND membership_status='approved')
$$;
-- Only service may ask whether a verified Auth session still exists.
CREATE FUNCTION gg_watch_private.session_active(m uuid,s uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM auth.sessions WHERE id=s AND user_id=m AND (not_after IS NULL OR not_after>now())) AND gg_watch_private.active(m)
$$;
REVOKE ALL ON FUNCTION gg_watch_private.active(uuid),gg_watch_private.session_active(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION gg_watch_private.active(uuid),gg_watch_private.session_active(uuid,uuid) TO service_role;
CREATE FUNCTION public.gg_watch_edge_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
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
  IF v->>'tokenHash' IS NULL OR v->>'tokenHash' !~ '^[a-f0-9]{64} THEN RAISE EXCEPTION 'Invalid device'; END IF;
  v:=v||jsonb_build_object('memberId',row_value->>'memberId','revoked',false);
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
  ) q; RETURN result;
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
  log_id_value:=public.save_workout_with_pt_links(v,assignment_value,NULL);
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  UPDATE gg_watch_private.attempts SET log_id=log_id_value WHERE device=d AND key=k AND digest=digest_value;
  RETURN to_jsonb(log_id_value);
 ELSE RAISE EXCEPTION 'Unsupported operation';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_edge_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_edge_query(jsonb) TO service_role;
COMMIT;
 OR (v->>'id')::uuid IS NULL OR v->>'expires' IS NULL OR (v->>'expires')::bigint<=ms OR (v->>'expires')::bigint>ms+7776010000 THEN RAISE EXCEPTION 'Invalid device'; END IF;
  v:=v||jsonb_build_object('memberId',row_value->>'memberId','revoked',false);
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
  ) q; RETURN result;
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
  log_id_value:=public.save_workout_with_pt_links(v,assignment_value,NULL);
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  UPDATE gg_watch_private.attempts SET log_id=log_id_value WHERE device=d AND key=k AND digest=digest_value;
  RETURN to_jsonb(log_id_value);
 ELSE RAISE EXCEPTION 'Unsupported operation';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_edge_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_edge_query(jsonb) TO service_role;
COMMIT;
