-- H69 bounded member-owned watch inbox and read-only history.
BEGIN;
CREATE TABLE gg_watch_private.inbox(
 device uuid PRIMARY KEY, member_id uuid NOT NULL, delivery_id uuid NOT NULL,
 wod_id uuid NOT NULL, expires_at timestamptz NOT NULL, received_at timestamptz
);
ALTER TABLE gg_watch_private.inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.inbox FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON gg_watch_private.inbox TO service_role;
CREATE POLICY watch_service_inbox ON gg_watch_private.inbox TO service_role USING(true) WITH CHECK(true);
CREATE FUNCTION public.gg_watch_sync_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op text:=p_request->>'op'; m uuid:=(p_request->>'member')::uuid; d uuid:=(p_request->>'device')::uuid; w uuid:=(p_request->>'wodId')::uuid;
 delivery uuid:=(p_request->>'deliveryId')::uuid; off integer:=coalesce((p_request->>'offset')::integer,0); n integer; result jsonb; old_claims text; old_sub text;
 day_value date:=(clock_timestamp() AT TIME ZONE 'Europe/Oslo')::date; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' OR m IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF op IN ('preview','send') THEN
  IF w IS NULL THEN RAISE EXCEPTION 'Invalid WOD'; END IF;
  -- Read using actual member RLS and explicit individual catalogue eligibility.
  old_claims:=current_setting('request.jwt.claims',true); old_sub:=current_setting('request.jwt.claim.sub',true);
  PERFORM set_config('request.jwt.claim.sub',m::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT to_jsonb(x) INTO result FROM public.wods x WHERE x.id=w AND NOT coalesce(x.is_archived,false) AND
   (x.is_published OR EXISTS(SELECT 1 FROM public.pt_wod_assignments a WHERE a.member_id=m AND a.wod_id=w AND a.status IN ('assigned','in_progress'))
   OR EXISTS(SELECT 1 FROM public.wod_daily_schedules s WHERE s.wod_id=w AND s.scheduled_date=day_value AND s.target_class_id IS NULL AND s.is_published));
  SET LOCAL ROLE service_role;
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true); PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  IF result IS NULL OR op='preview' THEN RETURN result; END IF;
  IF delivery IS NULL THEN RAISE EXCEPTION 'Missing delivery identity'; END IF;
  DELETE FROM gg_watch_private.inbox WHERE expires_at<=clock_timestamp();
  INSERT INTO gg_watch_private.inbox(device,member_id,delivery_id,wod_id,expires_at)
   SELECT (value->>'id')::uuid,m,delivery,w,clock_timestamp()+interval '12 hours' FROM gg_watch_private.devices
   WHERE value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms
   ON CONFLICT(device) DO UPDATE SET member_id=excluded.member_id,delivery_id=excluded.delivery_id,wod_id=excluded.wod_id,expires_at=excluded.expires_at,received_at=NULL;
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN jsonb_build_object('queued',n,'deliveryId',delivery);
 END IF;
 -- All watch operations bind the exact active token hash, member and device.
 IF d IS NULL OR NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=p_request->>'tokenHash' AND value->>'id'=d::text AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RAISE EXCEPTION 'Device scope mismatch'; END IF;
 IF op='inbox' THEN
  SELECT jsonb_build_object('wodId',wod_id,'deliveryId',delivery_id) INTO result FROM gg_watch_private.inbox WHERE device=d AND member_id=m AND expires_at>clock_timestamp(); RETURN result;
 ELSIF op='received' THEN
  UPDATE gg_watch_private.inbox SET received_at=coalesce(received_at,clock_timestamp()) WHERE device=d AND member_id=m AND delivery_id=delivery AND expires_at>clock_timestamp();
  RETURN to_jsonb(FOUND);
 ELSIF op='history' THEN
  IF off<0 OR off>10000 THEN RAISE EXCEPTION 'Invalid history offset'; END IF;
  old_claims:=current_setting('request.jwt.claims',true); old_sub:=current_setting('request.jwt.claim.sub',true);
  PERFORM set_config('request.jwt.claim.sub',m::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT coalesce(jsonb_agg(row_data ORDER BY workout_date DESC,id DESC),'[]'::jsonb) INTO result FROM (
   SELECT l.workout_date,l.id,jsonb_build_object('id',l.id,'title',left(coalesce(l.title,'Økt'),80),'date',l.workout_date,'format',left(coalesce(l.format,''),30),
    'rounds',l.score_rounds,'reps',l.score_reps,'kg',l.score_load_kg,'seconds',CASE WHEN l.score_time_seconds IS NOT NULL THEN l.score_time_seconds WHEN l.result_data->>'elapsed_seconds' ~ '^[0-9]{1,7}([.][0-9]{1,3})?$' THEN (l.result_data->>'elapsed_seconds')::numeric ELSE NULL END) row_data
    FROM public.workout_logs l WHERE l.member_id=m ORDER BY l.workout_date DESC,l.id DESC LIMIT 13 OFFSET off
  ) q;
  SET LOCAL ROLE service_role;
  PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true); PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  RETURN jsonb_build_object('rows',CASE WHEN jsonb_array_length(result)>12 THEN result-12 ELSE result END,'offset',off,'more',jsonb_array_length(result)>12);
 END IF;
 RAISE EXCEPTION 'Unknown operation';
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_sync_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_sync_query(jsonb) TO service_role;
COMMIT;
