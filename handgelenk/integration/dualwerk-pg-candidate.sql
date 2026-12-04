-- REVIEW ONLY. Isolated PostgreSQL candidate; no production migration.
BEGIN;
CREATE TABLE gg_watch_private.dualwerk(owner uuid PRIMARY KEY, version integer NOT NULL CHECK(version>0), value jsonb NOT NULL CHECK(jsonb_typeof(value)='object'));
ALTER TABLE gg_watch_private.dualwerk ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.dualwerk FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON gg_watch_private.dualwerk TO service_role;
CREATE POLICY dualwerk_service ON gg_watch_private.dualwerk TO service_role USING(true) WITH CHECK(true);
CREATE FUNCTION public.gg_watch_dualwerk_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE m uuid:=(p_request->>'member')::uuid; d uuid:=(p_request->>'device')::uuid; k text:=p_request->>'tokenHash'; op text:=p_request->>'op'; v int; r jsonb; n int; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR m IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF d IS NOT NULL OR k IS NOT NULL THEN
  IF d IS NULL OR k IS NULL OR k !~ '^[a-f0-9]{64}$' OR NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=k AND value->>'id'=d::text AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RAISE EXCEPTION 'Forbidden device' USING ERRCODE='42501'; END IF;
 END IF;
 IF op='read' THEN
  SELECT version,value INTO v,r FROM gg_watch_private.dualwerk WHERE owner=m;
  RETURN jsonb_build_object('version',coalesce(v,0),'row',r);
 ELSIF op='cas' THEN
  v:=(p_request->>'version')::int;r:=p_request->'row';
  IF v IS NULL OR v<0 OR v>=2147483646 OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR octet_length(r::text)>350000 OR r->>'deviceId' IS NULL OR (d IS NOT NULL AND r->>'deviceId'<>d::text) THEN RAISE EXCEPTION 'Invalid relay mutation'; END IF;
  IF NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE value->>'id'=r->>'deviceId' AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RAISE EXCEPTION 'Unknown relay device'; END IF;
  IF v=0 THEN INSERT INTO gg_watch_private.dualwerk(owner,version,value) VALUES(m,1,r) ON CONFLICT DO NOTHING;
  ELSE UPDATE gg_watch_private.dualwerk SET version=v+1,value=r WHERE owner=m AND version=v; END IF;
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN to_jsonb(n=1);
 END IF;
 RAISE EXCEPTION 'Unknown relay operation';
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_dualwerk_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_dualwerk_query(jsonb) TO service_role;
COMMIT;
