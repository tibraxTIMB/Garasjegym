SET ROLE authenticated;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN
 IF public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs')->>'shared'<>'false' THEN RAISE EXCEPTION 'default sharing is not off'; END IF;
 BEGIN INSERT INTO public.pt_history_sharing(member_id) VALUES('00000000-0000-4000-8000-000000000002'); RAISE EXCEPTION 'coach grants consent'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',false);
INSERT INTO public.pt_history_sharing(member_id) VALUES(auth.uid());
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',false);
DO $$
DECLARE a jsonb; b jsonb; r jsonb;
BEGIN
 a:=public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs');
 IF a->>'shared'<>'true' OR jsonb_array_length(a->'rows')<>200 THEN RAISE EXCEPTION 'page 1'; END IF;
 b:=public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs',(a->'rows'->199->>'id')::uuid);
 IF jsonb_array_length(b->'rows')<>1 THEN RAISE EXCEPTION 'page 2'; END IF;
 IF a#>>'{rows,0,origin}'<>'pt' OR a#>>'{rows,1,origin}'<>'class' OR a#>>'{rows,2,origin}'<>'self' THEN RAISE EXCEPTION 'origin'; END IF;
 IF a#>>'{rows,0,workout_exercises,0,workout_sets,0,load_kg}'<>'50' THEN RAISE EXCEPTION 'actual sets missing'; END IF;
 r:=public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','records');
 IF jsonb_array_length(r->'rows')<>1 THEN RAISE EXCEPTION 'manual PR missing'; END IF;
 IF a::text LIKE '%secret-%' OR r::text LIKE '%secret-%' OR a::text LIKE '%foreign%' THEN RAISE EXCEPTION 'private fields exposed'; END IF;
 IF EXISTS(SELECT 1 FROM public.pt_history_sharing) THEN RAISE EXCEPTION 'coach sees consent table'; END IF;
 BEGIN PERFORM public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000003','logs'); RAISE EXCEPTION 'unassigned read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000005',false);
DO $$ BEGIN BEGIN PERFORM public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs'); RAISE EXCEPTION 'inactive coach read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000004',false);
DO $$ BEGIN IF public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs')->>'shared'<>'true' THEN RAISE EXCEPTION 'approved admin denied'; END IF; END $$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',false);
DELETE FROM public.pt_history_sharing WHERE member_id=auth.uid();
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN IF public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs','10000000-0000-4000-8000-000000000001')->>'shared'<>'false' THEN RAISE EXCEPTION 'revoked page leaked'; END IF; END $$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000004',false);
DO $$ BEGIN IF public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs')->>'shared'<>'false' THEN RAISE EXCEPTION 'admin bypasses consent'; END IF; END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.gg_read_shared_pt_history('00000000-0000-4000-8000-000000000002','logs'); RAISE EXCEPTION 'anon read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SELECT 'PASS: consent, permissions, pagination, redaction, categories and revocation';
