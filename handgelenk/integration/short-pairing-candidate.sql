-- Candidate only: test against the deployed pairing RPC in an isolated database.
-- Do not enable short codes until all clients accept both formats.
BEGIN;
ALTER TABLE gg_watch_private.challenges ADD COLUMN IF NOT EXISTS short_code boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS gg_watch_private.short_claim_attempts (
 member_id uuid NOT NULL, attempted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS short_claim_attempts_time ON gg_watch_private.short_claim_attempts(attempted_at);
ALTER TABLE gg_watch_private.short_claim_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.short_claim_attempts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON gg_watch_private.short_claim_attempts TO service_role;
CREATE POLICY short_claim_service ON gg_watch_private.short_claim_attempts TO service_role USING(true) WITH CHECK(true);
CREATE FUNCTION public.gg_watch_short_pairing_query(p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op text:=p_request->>'op'; m uuid:=(p_request->>'member')::uuid;
 c text:=p_request->>'claimKey'; k text:=p_request->>'key'; t timestamptz; result jsonb;
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' OR c IS NULL OR c !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 -- Serialize the global budget. Failed claims return false, so their attempt rows commit.
 PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-short-v1',0));
 t:=clock_timestamp();
 IF op='start' THEN
  IF k IS NULL OR k !~ '^[a-f0-9]{64}$' THEN RETURN 'false'::jsonb; END IF;
  IF (SELECT count(*) FROM gg_watch_private.challenges WHERE short_code AND expires_at>t AND member_id IS NULL)>=6 THEN RETURN 'false'::jsonb; END IF;
  result:=public.gg_watch_pairing_query(p_request);
  IF result='true'::jsonb THEN
   UPDATE gg_watch_private.challenges SET short_code=true,expires_at=clock_timestamp()+interval '5 minutes' WHERE key=k;
  END IF;
  RETURN result;
 ELSIF op='claim' THEN
  IF m IS NULL OR NOT gg_watch_private.active(m) THEN RETURN 'false'::jsonb; END IF;
  DELETE FROM gg_watch_private.short_claim_attempts WHERE attempted_at<=t-interval '5 minutes';
  IF (SELECT count(*) FROM gg_watch_private.short_claim_attempts)>=12 OR
     (SELECT count(*) FROM gg_watch_private.short_claim_attempts WHERE member_id=m)>=3 THEN RETURN 'false'::jsonb; END IF;
  INSERT INTO gg_watch_private.short_claim_attempts(member_id,attempted_at) VALUES(m,t);
  IF NOT EXISTS(SELECT 1 FROM gg_watch_private.challenges WHERE claim_key=c AND short_code AND expires_at>t AND member_id IS NULL) THEN RETURN 'false'::jsonb; END IF;
  -- Existing RPC retains physical identity, token rotation and member scope.
  RETURN public.gg_watch_pairing_query(p_request);
 END IF;
 RAISE EXCEPTION 'Unknown operation';
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_short_pairing_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_short_pairing_query(jsonb) TO service_role;
COMMIT;
