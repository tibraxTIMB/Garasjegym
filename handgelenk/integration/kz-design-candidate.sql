-- Staged after H67/H69, not production migration. No health information.
BEGIN;
CREATE TABLE gg_watch_private.design_config(member uuid PRIMARY KEY, revision integer NOT NULL CHECK(revision>0), design jsonb NOT NULL);
CREATE TABLE gg_watch_private.design_override(device uuid PRIMARY KEY,member uuid NOT NULL,revision integer NOT NULL CHECK(revision>0),design jsonb NOT NULL);
ALTER TABLE gg_watch_private.design_override ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.design_override FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON gg_watch_private.design_override TO service_role;
CREATE POLICY service_override ON gg_watch_private.design_override TO service_role USING(true) WITH CHECK(true);
CREATE TABLE gg_watch_private.design_ack(device uuid PRIMARY KEY, member uuid NOT NULL, revision integer NOT NULL CHECK(revision>0));
ALTER TABLE gg_watch_private.design_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE gg_watch_private.design_ack ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gg_watch_private.design_config,gg_watch_private.design_ack FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON gg_watch_private.design_config,gg_watch_private.design_ack TO service_role;
CREATE POLICY service_design ON gg_watch_private.design_config TO service_role USING(true) WITH CHECK(true);
CREATE POLICY service_ack ON gg_watch_private.design_ack TO service_role USING(true) WITH CHECK(true);
CREATE FUNCTION public.gg_watch_design_query(p_request jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE op text:=p_request->>'op'; m uuid:=(p_request->>'member')::uuid; d uuid:=(p_request->>'device')::uuid; v jsonb:=p_request->'design'; rev integer:=0; effective integer:=0; ack integer; expected integer; cfg jsonb; devs jsonb; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
BEGIN
 IF current_user<>'service_role' OR m IS NULL OR NOT gg_watch_private.active(m) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF d IS NOT NULL AND op IN ('get','set') AND NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE value->>'id'=d::text AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RAISE EXCEPTION 'Device scope mismatch'; END IF;
 IF op='set' THEN
  expected:=(p_request->>'expectedRevision')::integer;
  IF expected IS NULL OR expected<0 OR expected>=2147483646 OR jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid design'; END IF;
  IF NOT (v ?& ARRAY['accent','largeTimer','ring','showPulse','showNext']) OR EXISTS(SELECT 1 FROM jsonb_object_keys(v) AS k(key) WHERE k.key NOT IN ('accent','largeTimer','ring','showPulse','showNext','showGraph','highContrast','pageProfile')) OR (v ? 'pageProfile' AND (jsonb_typeof(v->'pageProfile') IS DISTINCT FROM 'string' OR v->>'pageProfile' NOT IN ('local','focus','performance','complete'))) OR (v ? 'showGraph' AND jsonb_typeof(v->'showGraph') IS DISTINCT FROM 'boolean') OR (v ? 'highContrast' AND jsonb_typeof(v->'highContrast') IS DISTINCT FROM 'boolean') OR v->>'accent' NOT IN ('orange','blue','white','red') OR jsonb_typeof(v->'accent') IS DISTINCT FROM 'string' OR jsonb_typeof(v->'largeTimer') IS DISTINCT FROM 'boolean' OR jsonb_typeof(v->'ring') IS DISTINCT FROM 'boolean' OR jsonb_typeof(v->'showPulse') IS DISTINCT FROM 'boolean' OR jsonb_typeof(v->'showNext') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Invalid design'; END IF;
  IF expected=0 THEN INSERT INTO gg_watch_private.design_config VALUES(m,1,CASE WHEN d IS NULL THEN v ELSE '{"accent":"orange","largeTimer":true,"ring":true,"showPulse":true,"showNext":true,"showGraph":true,"highContrast":false,"pageProfile":"local"}'::jsonb END) ON CONFLICT DO NOTHING;
  ELSE UPDATE gg_watch_private.design_config SET revision=revision+1,design=CASE WHEN d IS NULL THEN v ELSE design END WHERE member=m AND revision=expected; END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revision conflict'; END IF;
  IF d IS NULL THEN DELETE FROM gg_watch_private.design_override WHERE member=m;
  ELSE INSERT INTO gg_watch_private.design_override VALUES(d,m,expected+1,v) ON CONFLICT(device) DO UPDATE SET revision=excluded.revision,design=excluded.design WHERE gg_watch_private.design_override.member=m; END IF;
 ELSIF op NOT IN ('get','watch') OR op IS NULL THEN RAISE EXCEPTION 'Invalid operation'; END IF;
 SELECT revision,design INTO rev,cfg FROM gg_watch_private.design_config WHERE member=m;
 rev:=coalesce(rev,0); effective:=rev;
 IF d IS NOT NULL AND EXISTS(SELECT 1 FROM gg_watch_private.design_override WHERE member=m AND device=d) THEN SELECT revision,design INTO effective,cfg FROM gg_watch_private.design_override WHERE member=m AND device=d; END IF;
 IF op='watch' THEN
  IF d IS NULL OR NOT EXISTS(SELECT 1 FROM gg_watch_private.devices WHERE key=p_request->>'tokenHash' AND value->>'id'=d::text AND value->>'memberId'=m::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms) THEN RAISE EXCEPTION 'Device scope mismatch'; END IF;
  ack:=(p_request->>'appliedRevision')::integer;
  IF ack>0 AND ack<=effective THEN INSERT INTO gg_watch_private.design_ack VALUES(d,m,ack) ON CONFLICT(device) DO UPDATE SET revision=excluded.revision WHERE gg_watch_private.design_ack.member=m; END IF;
  RETURN jsonb_build_object('revision',effective,'design',cfg);
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('deviceId',x.value->>'id','appliedRevision',coalesce(a.revision,0),'targetRevision',coalesce(o.revision,rev))),'[]'::jsonb) INTO devs FROM gg_watch_private.devices x LEFT JOIN gg_watch_private.design_ack a ON a.device=(x.value->>'id')::uuid AND a.member=m LEFT JOIN gg_watch_private.design_override o ON o.device=(x.value->>'id')::uuid AND o.member=m WHERE x.value->>'memberId'=m::text AND NOT coalesce((x.value->>'revoked')::boolean,false) AND (x.value->>'expires')::bigint>ms;
 RETURN jsonb_build_object('revision',rev,'targetRevision',effective,'design',cfg,'devices',devs);
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_design_query(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_design_query(jsonb) TO service_role;
COMMIT;
