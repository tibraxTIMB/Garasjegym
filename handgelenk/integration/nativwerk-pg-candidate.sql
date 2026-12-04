-- N11D review candidate: additive, private, service-only, no live application.
BEGIN;
CREATE TABLE gg_watch_private.native_launch(
 owner_id uuid NOT NULL, device_id uuid NOT NULL, attempt_id text NOT NULL,
 digest text NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'), receipt jsonb NOT NULL,
 PRIMARY KEY(owner_id,attempt_id), CHECK(length(attempt_id)<=44)
);
ALTER TABLE gg_watch_private.native_launch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.native_launch FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON gg_watch_private.native_launch TO service_role;
CREATE POLICY native_service_read ON gg_watch_private.native_launch FOR SELECT TO service_role USING(true);
CREATE POLICY native_service_insert ON gg_watch_private.native_launch FOR INSERT TO service_role WITH CHECK(true);
CREATE FUNCTION public.gg_watch_native_receipt(p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE m uuid:=(p_request->>'member')::uuid; d uuid:=(p_request->>'device')::uuid;
 a text:=p_request->>'attemptId'; h text:=p_request->>'digest'; v jsonb:=p_request->'receipt';
 p jsonb; old gg_watch_private.native_launch%ROWTYPE; t bigint; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR m IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_request->>'op'='load' THEN
  SELECT receipt INTO p FROM gg_watch_private.native_launch WHERE owner_id=m AND attempt_id=a;
  RETURN p;
 END IF;
 IF p_request->>'op' IS DISTINCT FROM 'record' OR d IS NULL OR NOT EXISTS(
  SELECT 1 FROM gg_watch_private.devices WHERE key=p_request->>'tokenHash' AND value->>'id'=d::text AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms
 ) THEN RAISE EXCEPTION 'Device scope mismatch'; END IF;
 IF a IS NULL OR a !~ '^[a-f0-9]{32}-[0-9]{9,10}$' OR h IS NULL OR h !~ '^[a-f0-9]{64}$' OR jsonb_typeof(v) IS DISTINCT FROM 'object' OR length(v::text)>70000
 OR v->>'ownerId' IS DISTINCT FROM m::text OR v->>'deviceId' IS DISTINCT FROM d::text OR v->>'attemptId' IS DISTINCT FROM a OR v->>'state' IS DISTINCT FROM 'launch-intent'
 OR v->>'version' IS DISTINCT FROM '1' OR v->>'planId' IS DISTINCT FROM split_part(a,'-',1) OR v->>'launchEpoch' IS DISTINCT FROM split_part(a,'-',2)
 OR v->>'workoutName' IS DISTINCT FROM ('GG '||left(split_part(a,'-',1),12))
 OR coalesce(v->>'restSeconds','') !~ '^[0-9]{1,4}$' OR (v->>'restSeconds')::int>1800 THEN RAISE EXCEPTION 'Invalid receipt'; END IF;
 t:=(v->>'launchEpoch')::bigint;
 IF t<946684800 OR t>4102444800 OR t*1000>ms+60000 OR t*1000<ms-2592000000 THEN RAISE EXCEPTION 'Invalid receipt time'; END IF;
 SELECT value INTO p FROM gg_watch_private.plans WHERE device=d AND key=v->>'planId';
 IF p IS NULL OR p IS DISTINCT FROM v->'plan' OR p->>'format' IS DISTINCT FROM 'Strength' THEN RAISE EXCEPTION 'Unknown issued plan'; END IF;
 INSERT INTO gg_watch_private.native_launch VALUES(m,d,a,h,v) ON CONFLICT(owner_id,attempt_id) DO NOTHING;
 SELECT * INTO old FROM gg_watch_private.native_launch WHERE owner_id=m AND attempt_id=a;
 RETURN to_jsonb(old.device_id=d AND old.digest=h AND old.receipt=v);
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_native_receipt(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_native_receipt(jsonb) TO service_role;
COMMIT;
