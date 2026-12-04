-- E02 additive candidate. Execute only after isolated RLS tests.
BEGIN;
CREATE TABLE public.garmin_exercise_approvals (
 owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
 variant_key text NOT NULL,
 fit_category text NOT NULL CHECK(fit_category ~ '^[A-Za-z][A-Za-z0-9_]{0,79}$' AND fit_category<>'unknown'),
 fit_subtype text NOT NULL CHECK(fit_subtype ~ '^[A-Za-z0-9][A-Za-z0-9_]{0,119}$'),
 profile_version text NOT NULL CHECK(profile_version='21.217.0'),
 equipment text,
 PRIMARY KEY(owner_id,exercise_id,variant_key),
 CHECK(variant_key=fit_category||':'||fit_subtype OR (
 variant_key='default' AND exercise_id='9630ac24-7fd4-4327-a116-3fad31330ab0'
 AND fit_category='row' AND fit_subtype IN ('barbellRow','bentOverRowWithBarbell')))
);
ALTER TABLE public.garmin_exercise_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.garmin_exercise_approvals FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.garmin_exercise_approvals TO authenticated;
GRANT SELECT ON public.garmin_exercise_approvals TO service_role;
CREATE POLICY garmin_approval_read ON public.garmin_exercise_approvals FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()) AND (SELECT public.is_active_user()));
CREATE POLICY garmin_approval_insert ON public.garmin_exercise_approvals FOR INSERT TO authenticated WITH CHECK(owner_id=(SELECT auth.uid()) AND (SELECT public.is_active_user()));
CREATE POLICY garmin_approval_update ON public.garmin_exercise_approvals FOR UPDATE TO authenticated USING(owner_id=(SELECT auth.uid()) AND (SELECT public.is_active_user())) WITH CHECK(owner_id=(SELECT auth.uid()) AND (SELECT public.is_active_user()));
CREATE POLICY garmin_approval_delete ON public.garmin_exercise_approvals FOR DELETE TO authenticated USING(owner_id=(SELECT auth.uid()) AND (SELECT public.is_active_user()));
COMMIT;
