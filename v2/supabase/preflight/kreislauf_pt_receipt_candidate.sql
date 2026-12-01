-- KREISLAUF K06 reviewed candidate. Run in isolated PostgreSQL rehearsal first.
-- No expanded SELECT policy on notifications. No public SECURITY DEFINER.
BEGIN;
CREATE OR REPLACE FUNCTION app_private.pt_appointment_receipt(p_session_id uuid,p_member_id uuid)
RETURNS TABLE(event_kind text, sent_at timestamptz, read_at timestamptz, acknowledged_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $body$
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_active_user(),false)
    OR p_session_id IS NULL OR p_member_id IS NULL
    OR NOT (coalesce(public.is_admin_or_manager(),false) OR coalesce(app_private.is_pt_coach_for_member(p_member_id),false)) THEN
   RAISE EXCEPTION 'PT receipt access denied' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.pt_sessions s WHERE s.id=p_session_id
     AND (s.client_id=p_member_id OR EXISTS(
       SELECT 1 FROM public.pt_bookings b WHERE b.session_id=s.id AND b.member_id=p_member_id))
 ) THEN
   RAISE EXCEPTION 'PT receipt access denied' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
 SELECT CASE WHEN n.dedupe_key LIKE 'pt-session-cancel:%' THEN 'cancelled'::text ELSE 'changed'::text END,
        n.created_at,n.read_at,n.acknowledged_at
 FROM public.notifications n
 WHERE n.recipient_id=p_member_id AND n.category='pt' AND n.href='pt-studio' AND n.requires_ack
   AND (n.dedupe_key LIKE ('pt-session-cancel:'||p_session_id::text||':%')
     OR n.dedupe_key LIKE ('pt-session-change:'||p_session_id::text||':%'))
 ORDER BY n.created_at DESC,n.id DESC LIMIT 1;
END;
$body$;
REVOKE ALL ON FUNCTION app_private.pt_appointment_receipt(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION app_private.pt_appointment_receipt(uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_pt_appointment_receipt(p_session_id uuid,p_member_id uuid)
RETURNS TABLE(event_kind text, sent_at timestamptz, read_at timestamptz, acknowledged_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $body$
 SELECT * FROM app_private.pt_appointment_receipt(p_session_id,p_member_id);
$body$;
REVOKE ALL ON FUNCTION public.get_pt_appointment_receipt(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_pt_appointment_receipt(uuid,uuid) TO authenticated;
COMMIT;
