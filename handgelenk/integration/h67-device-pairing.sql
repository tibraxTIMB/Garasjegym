-- H67 additive watch-initiated pairing; no change to existing accounts or logs.
BEGIN;
CREATE TABLE gg_watch_private.challenges(
 key text PRIMARY KEY CHECK(key ~ '^[a-f0-9]{64}$'),
 claim_key text UNIQUE NOT NULL CHECK(claim_key ~ '^[a-f0-9]{64}$'),
 device uuid UNIQUE NOT NULL,
 expires_at timestamptz NOT NULL,
 member_id uuid
);
ALTER TABLE gg_watch_private.challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.challenges FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON gg_watch_private.challenges TO service_role;
CREATE POLICY watch_service_challenges ON gg_watch_private.challenges TO service_role USING(true) WITH CHECK(true);
CREATE FUNCTION public.gg_watch_pairing_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op text:=p_request->>'op'; k text:=p_request->>'key'; c text:=p_request->>'claimKey'; d uuid:=(p_request->>'device')::uuid; m uuid:=(p_request->>'member')::uuid; ch gg_watch_private.challenges%ROWTYPE; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF op IN ('start','pending') AND (k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid key'; END IF;
 IF op IN ('start','claim') AND (c IS NULL OR c !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid claim'; END IF;
 CASE op
 WHEN 'start' THEN
  IF d IS NULL THEN RAISE EXCEPTION 'Invalid device'; END IF;
  -- Bound anonymous outstanding requests; serialize the cap and expiry cleanup.
  PERFORM pg_advisory_xact_lock(hashtextextended('gg-watch-challenge-start',0));
  DELETE FROM gg_watch_private.challenges WHERE expires_at<=clock_timestamp();
  IF (SELECT count(*) FROM gg_watch_private.challenges)>=64 THEN RETURN 'false'::jsonb; END IF;
  INSERT INTO gg_watch_private.challenges(key,claim_key,device,expires_at) VALUES(k,c,d,clock_timestamp()+interval '10 minutes') ON CONFLICT DO NOTHING;
  RETURN to_jsonb(FOUND);
 WHEN 'pending' THEN
  RETURN to_jsonb(EXISTS(SELECT 1 FROM gg_watch_private.challenges WHERE key=k AND expires_at>clock_timestamp() AND member_id IS NULL));
 WHEN 'claim' THEN
  IF NOT gg_watch_private.active(m) THEN RETURN 'false'::jsonb; END IF;
  -- Claim and device creation are atomic, single-use; no token is returned to web.
  UPDATE gg_watch_private.challenges SET member_id=m WHERE claim_key=c AND expires_at>clock_timestamp() AND member_id IS NULL RETURNING * INTO ch;
  IF NOT FOUND THEN RETURN 'false'::jsonb; END IF;
  INSERT INTO gg_watch_private.devices(key,value) VALUES(ch.key,jsonb_build_object('id',ch.device,'memberId',m,'tokenHash',ch.key,'now',ms,'expires',ms+7776000000,'revoked',false));
  RETURN 'true'::jsonb;
 ELSE RAISE EXCEPTION 'Unknown operation';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_pairing_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_pairing_query(jsonb) TO service_role;
COMMIT;
