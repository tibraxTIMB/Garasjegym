-- REVIEW ONLY: not a migration. No production application authorized by this file.
-- Use existing verified PT access helpers; keep skill mastery independent of programs and logs.
BEGIN;
CREATE TABLE public.pt_skill_progress (
 member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 concept_id text NOT NULL,
 concept_version integer NOT NULL DEFAULT 1 CHECK (concept_version=1),
 assessed_level integer NOT NULL,
 assessed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid(),
 assessed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(member_id,concept_id,concept_version),
 CHECK (concept_id IN ('pullup','clean','wall-handstand','toes-to-bar','pistol','push-jerk','snatch','double-under')),
 CHECK (assessed_level BETWEEN 0 AND CASE concept_id WHEN 'clean' THEN 6 WHEN 'wall-handstand' THEN 6 WHEN 'push-jerk' THEN 4 ELSE 5 END)
);
ALTER TABLE public.pt_skill_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pt_skill_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pt_skill_progress TO authenticated;
GRANT INSERT (member_id,concept_id,concept_version,assessed_level,assessed_by) ON public.pt_skill_progress TO authenticated;
GRANT UPDATE (assessed_level,assessed_by) ON public.pt_skill_progress TO authenticated;

CREATE POLICY pt_skill_read ON public.pt_skill_progress FOR SELECT TO authenticated
USING (public.is_active_user() AND (member_id=(SELECT auth.uid()) OR public.is_admin_or_manager() OR app_private.is_pt_coach_for_member(member_id)));
CREATE POLICY pt_skill_insert ON public.pt_skill_progress FOR INSERT TO authenticated
WITH CHECK (public.is_active_user() AND member_id<>(SELECT auth.uid()) AND assessed_by=(SELECT auth.uid()) AND (public.is_admin_or_manager() OR app_private.is_pt_coach_for_member(member_id)));
CREATE POLICY pt_skill_update ON public.pt_skill_progress FOR UPDATE TO authenticated
USING (public.is_active_user() AND member_id<>(SELECT auth.uid()) AND (public.is_admin_or_manager() OR app_private.is_pt_coach_for_member(member_id)))
WITH CHECK (public.is_active_user() AND member_id<>(SELECT auth.uid()) AND assessed_by=(SELECT auth.uid()) AND (public.is_admin_or_manager() OR app_private.is_pt_coach_for_member(member_id)));

CREATE FUNCTION app_private.stufenwerk_assessed_at() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN NEW.assessed_at=now(); RETURN NEW; END;
$$;
REVOKE ALL ON FUNCTION app_private.stufenwerk_assessed_at() FROM PUBLIC;
CREATE TRIGGER stufenwerk_assessed_at BEFORE UPDATE ON public.pt_skill_progress FOR EACH ROW EXECUTE FUNCTION app_private.stufenwerk_assessed_at();
COMMIT;
