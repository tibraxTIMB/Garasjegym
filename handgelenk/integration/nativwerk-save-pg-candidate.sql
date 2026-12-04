-- N11E: service-only atomic native result candidate. Apply to disposable fixture first.
BEGIN;
CREATE TABLE gg_watch_private.native_result(
 owner_id uuid NOT NULL, activity_id text NOT NULL CHECK(activity_id ~ '^[1-9][0-9]{0,19}$'),
 attempt_id text NOT NULL, digest text NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'),
 log_id uuid NOT NULL,
 PRIMARY KEY(owner_id,activity_id), UNIQUE(owner_id,attempt_id),
 FOREIGN KEY(owner_id,attempt_id) REFERENCES gg_watch_private.native_launch(owner_id,attempt_id)
);
ALTER TABLE gg_watch_private.native_result ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.native_result FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON gg_watch_private.native_result TO service_role;
CREATE POLICY native_result_read ON gg_watch_private.native_result FOR SELECT TO service_role USING(true);
CREATE POLICY native_result_insert ON gg_watch_private.native_result FOR INSERT TO service_role WITH CHECK(true);
CREATE FUNCTION public.gg_watch_native_result(p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE m uuid:=(p_request->>'ownerId')::uuid; a text:=p_request->>'attemptId'; aid text:=p_request->>'activityId'; h text:=p_request->>'digest';
 v jsonb:=p_request->'payload'; r jsonb; old gg_watch_private.native_result%ROWTYPE; n integer; lid uuid; token uuid; old_claims text; old_sub text;
BEGIN
 IF current_user<>'service_role' OR m IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_request->>'op'='links' THEN
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('ownerId',owner_id,'activityId',activity_id,'attemptId',attempt_id,'logId',log_id)),'[]'::jsonb) FROM gg_watch_private.native_result WHERE owner_id=m);
 END IF;
 IF p_request->>'op' IS DISTINCT FROM 'save' OR aid IS NULL OR aid !~ '^[1-9][0-9]{0,19}$' OR a IS NULL OR a !~ '^[a-f0-9]{32}-[0-9]{9,10}$' OR h IS NULL OR h !~ '^[a-f0-9]{64}$' OR jsonb_typeof(v) IS DISTINCT FROM 'object' OR length(v::text)>70000 THEN RAISE EXCEPTION 'Invalid result'; END IF;
 -- Serialize all native imports for one owner; both unique identities are also enforced.
 PERFORM pg_advisory_xact_lock(hashtextextended('gg-native-owner:'||m::text,0));
 SELECT count(*) INTO n FROM gg_watch_private.native_result WHERE owner_id=m AND (activity_id=aid OR attempt_id=a);
 IF n>0 THEN
  SELECT * INTO old FROM gg_watch_private.native_result WHERE owner_id=m AND activity_id=aid AND attempt_id=a;
  IF n=1 AND old.digest=h THEN RETURN jsonb_build_object('status','already-saved','logId',old.log_id); END IF;
  RETURN jsonb_build_object('status','conflict');
 END IF;
 SELECT receipt INTO r FROM gg_watch_private.native_launch WHERE owner_id=m AND attempt_id=a;
 IF r IS NULL OR v#>>'{result_data,source}' IS DISTINCT FROM 'garmin_native' OR v#>>'{result_data,participation_verified}' IS DISTINCT FROM 'individual'
 OR v#>>'{result_data,garmin_native,activity_id}' IS DISTINCT FROM aid OR v#>>'{result_data,garmin_native,attempt_id}' IS DISTINCT FROM a
 OR v#>>'{result_data,garmin_native,plan_id}' IS DISTINCT FROM r->>'planId' OR v->>'source_wod_id' IS DISTINCT FROM r#>>'{plan,wodId}'
 OR v->>'workout_date' IS DISTINCT FROM r->>'workoutDate' OR v->>'format' IS DISTINCT FROM 'Strength' OR v->>'class_live_session_id' IS NOT NULL
 OR coalesce(v#>>'{result_data,garmin_native,original_sha256}','') !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'Unbound native result'; END IF;
 token:=(v->>'save_token')::uuid;
 IF token IS NULL OR p_request->>'saveToken' IS DISTINCT FROM token::text THEN RAISE EXCEPTION 'Invalid save token'; END IF;
 -- Do not silently overwrite or merge an older log with Garmin metadata.
 IF EXISTS(SELECT 1 FROM public.workout_logs l WHERE l.member_id=m AND (l.save_token=token OR l.result_data#>>'{garmin_native,activity_id}'=aid OR l.result_data#>>'{native_recording,start_epoch}'=v#>>'{result_data,garmin_native,start_epoch}')) THEN
  RETURN jsonb_build_object('status','review-required');
 END IF;
 old_claims:=current_setting('request.jwt.claims',true); old_sub:=current_setting('request.jwt.claim.sub',true);
 PERFORM set_config('request.jwt.claim.sub',m::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;
 lid:=public.save_workout_atomic(v);
 SET LOCAL ROLE service_role;
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true); PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 IF NOT EXISTS(SELECT 1 FROM public.workout_logs WHERE id=lid AND member_id=m AND save_token=token AND result_data#>>'{garmin_native,activity_id}'=aid AND result_data#>>'{garmin_native,attempt_id}'=a) THEN RAISE EXCEPTION 'Save acknowledgement mismatch'; END IF;
 INSERT INTO gg_watch_private.native_result VALUES(m,aid,a,h,lid);
 RETURN jsonb_build_object('status','saved','logId',lid);
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_native_result(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_native_result(jsonb) TO service_role;
COMMIT;
