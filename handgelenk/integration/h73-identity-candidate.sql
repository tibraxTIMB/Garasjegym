-- EINHEITWERK: additive device identity, reviewed on a disposable database first.
BEGIN;
ALTER TABLE gg_watch_private.challenges ADD COLUMN IF NOT EXISTS physical_hash text CHECK(physical_hash IS NULL OR physical_hash ~ '^[a-f0-9]{64}$');
CREATE UNIQUE INDEX IF NOT EXISTS watch_physical_member_idx ON gg_watch_private.devices ((value->>'memberId'),(value->>'physicalHash')) WHERE value->>'physicalHash' IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS watch_primary_member_idx ON gg_watch_private.devices ((value->>'memberId')) WHERE value->>'primary'='true';
CREATE OR REPLACE FUNCTION public.gg_watch_pairing_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op text:=p_request->>'op'; k text:=p_request->>'key'; c text:=p_request->>'claimKey'; d uuid:=(p_request->>'device')::uuid; m uuid:=(p_request->>'member')::uuid; ch gg_watch_private.challenges%ROWTYPE; ph text:=p_request->>'physicalHash'; replacement uuid:=(p_request->>'replaceDeviceId')::uuid; existing gg_watch_private.devices%ROWTYPE; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR jsonb_typeof(p_request) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF ph IS NOT NULL AND ph !~ '^[a-f0-9]{64} AND (k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid key'; END IF;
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
  UPDATE gg_watch_private.challenges SET member_id=m WHERE key=ch.key;
  IF existing.key IS NOT NULL THEN
   -- Keep logical device ID, name, primary flag, settings, plans and attempt identities.
   -- The old bearer token stops working; a physical identifier alone never authorizes anything.
   UPDATE gg_watch_private.devices SET key=ch.key,value=existing.value||jsonb_build_object('tokenHash',ch.key,'physicalHash',ch.physical_hash,'expires',ms+7776000000,'revoked',false,'lastSeen',ms) WHERE key=existing.key;
  ELSE
   INSERT INTO gg_watch_private.devices(key,value) VALUES(ch.key,jsonb_strip_nulls(jsonb_build_object('id',ch.device,'memberId',m,'tokenHash',ch.key,'physicalHash',ch.physical_hash,'now',ms,'expires',ms+7776000000,'revoked',false)));
  END IF;
  RETURN 'true'::jsonb;
 ELSE RAISE EXCEPTION 'Unknown operation';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_pairing_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_pairing_query(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.gg_watch_identity_query(p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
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
  UPDATE gg_watch_private.devices SET value=value-'primary' WHERE value->>'memberId'=m::text AND value->>'primary'='true';
  UPDATE gg_watch_private.devices SET value=value||'{"primary":true}'::jsonb WHERE value->>'memberId'=m::text AND value->>'id'=d::text;
  RETURN to_jsonb(FOUND);
 END IF;
 RAISE EXCEPTION 'Unknown operation';
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_identity_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_identity_query(jsonb) TO service_role;
COMMIT;
