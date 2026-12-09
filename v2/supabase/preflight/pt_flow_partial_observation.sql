\set ON_ERROR_STOP on
-- Diagnostic only. Run against an empty disposable local database named
-- pt_flow_rehearsal. Never run against any hosted or production database.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'pt_flow_rehearsal'
    OR to_regclass('public.pt_program_sessions') IS NOT NULL
    OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('authenticated', 'anon'))
  THEN
    RAISE EXCEPTION 'Use a fresh disposable pt_flow_rehearsal database';
  END IF;
END; $$;
\ir pt_flow_fixture.sql
\ir pt_flow_unlock_candidate.sql

-- OBSERVATION START: the checked-in fixture currently advances a sequence
-- even when the workout is a partial attempt. A future implementation should
-- assert the desired no-advance rule separately, not weaken this observation.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
UPDATE public.pt_programs SET flow_unlock_mode='sequence'
 WHERE id='10000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);

DO $$
DECLARE
  v_first uuid := '20000000-0000-4000-8000-000000000001';
  v_next uuid := '20000000-0000-4000-8000-000000000002';
  v_attempt uuid := '40000000-0000-4000-8000-000000000001';
  v_receipt uuid;
BEGIN
  IF NOT public.pt_flow_can_start(v_first) OR public.pt_flow_can_start(v_next) THEN
    RAISE EXCEPTION 'Synthetic sequence is not isolated or correctly initialized';
  END IF;
  v_receipt := public.save_workout_with_pt_links(
    jsonb_build_object('id',v_attempt,'source_wod_id','30000000-0000-4000-8000-000000000001',
      'result_data',jsonb_build_object('completed',false,'completion_status','incomplete','elapsed_seconds',16)),
    NULL,v_first);
  IF v_receipt <> v_attempt OR NOT EXISTS (
    SELECT 1 FROM public.pt_program_sessions
     WHERE id=v_first AND status='completed' AND workout_log_id=v_attempt
  ) OR NOT public.pt_flow_can_start(v_next) THEN
    RAISE EXCEPTION 'Checked-in legacy progression behavior differs; update the observation';
  END IF;
  RAISE NOTICE 'Observed: incomplete attempt linked; legacy plan marked completed and next session opened';
END; $$;
RESET ROLE;
ROLLBACK;
