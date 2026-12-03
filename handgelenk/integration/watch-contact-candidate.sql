BEGIN;
CREATE FUNCTION public.gg_watch_touch_device(p_key text,p_device uuid,p_member uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE ms bigint:=floor(extract(epoch from clock_timestamp())*1000); existing jsonb;
BEGIN
 IF current_user<>'service_role' OR p_key IS NULL OR p_key !~ '^[a-f0-9]{64}$' OR p_device IS NULL OR p_member IS NULL OR NOT gg_watch_private.active(p_member) THEN RETURN false; END IF;
 SELECT value INTO existing FROM gg_watch_private.devices WHERE key=p_key AND value->>'id'=p_device::text AND value->>'memberId'=p_member::text AND NOT coalesce((value->>'revoked')::boolean,false) AND (value->>'expires')::bigint>ms FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF coalesce((existing->>'lastSeen')::bigint,0)<=ms-60000 OR (existing->>'expires')::bigint<ms+2592000000 THEN
 UPDATE gg_watch_private.devices SET value=value||jsonb_build_object('lastSeen',ms,'expires',greatest((value->>'expires')::bigint,ms+7776000000)) WHERE key=p_key;
 END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.gg_watch_touch_device(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gg_watch_touch_device(text,uuid,uuid) TO service_role;
COMMIT;
