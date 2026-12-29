import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const {PGlite}=await import(process.env.GG_PGLITE_MODULE||'@electric-sql/pglite')
const file=p=>readFileSync(p,'utf8')
const repo=fileURLToPath(new URL('../supabase/',import.meta.url))
const db=new PGlite()
const rows=async(sql,params=[])=> (await db.query(sql,params)).rows
const one=async(...args)=>(await rows(...args))[0]
const scalar=async(...args)=>Object.values(await one(...args))[0]
const root=()=>db.exec('reset role')
async function actor(id,role='authenticated'){
 await root();await rows("select set_config('request.jwt.claim.sub',$1,false)",[id||''])
 await db.exec('set role '+role)
}
const uuid=i=>'a0000000-1111-4111-8111-'+String(i).padStart(12,'0')
const [h,p,z,d,wPartner,wBattle]=[1,2,3,4,10,11].map(uuid)
let passed=0
const pass=t=>{console.log('PASS',t);passed++}
try{
 await db.waitReady
 console.log('version',await scalar('show server_version'))
 await db.exec(file(repo+'preflight/synchron_pg_fixture.sql'))
 await db.exec(`
 create role service_role nologin;
 alter table public.profiles add column display_name text;
 alter table public.wods add column category text not null default 'main';
 alter table public.workout_logs add column updated_at timestamptz default now();
 alter table public.notifications add column read_at timestamptz, add column resolved_at timestamptz;
 create table public.workout_exercises(id uuid primary key default gen_random_uuid(), workout_log_id uuid not null references public.workout_logs(id) on delete cascade, exercise_id uuid, exercise_name text, sort_order int);
 create table public.workout_sets(id uuid primary key default gen_random_uuid(), workout_exercise_id uuid references public.workout_exercises(id), set_number int, reps numeric);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;
 create function public.is_active_user() returns boolean language sql security definer stable set search_path=pg_catalog,pg_temp as $$ select exists(select from public.profiles where id=auth.uid() and active and membership_status='approved') $$;
 grant select on public.workout_logs,public.profiles to authenticated;
 create policy only_me on public.workout_logs for select to authenticated using (member_id=auth.uid());
 create policy only_me on public.profiles for select to authenticated using (id=auth.uid());
 `)
 for(const migration of ['20261228210000_partner_receipts_sets','20261229203500_battle_team_receipts','20261229222500_battle_machine_scores','20261230001000_partner_history_names','20261230010000_calorie_battle_round_balance']){
  await db.exec(file(repo+'migrations/'+migration+'.sql'))
 }
 for(const [id,name,role] of [[h,'Test A','member'],[p,'  Test B  ','member'],[z,'Test Z','admin'],[d,'Test D','member']]){
  await rows('insert into public.profiles(id,display_name,role,active,membership_status) values($1,$2,$3,true,\'approved\')',[id,name,role])
 }
 for(const [id,participation] of [[wPartner,'partner'],[wBattle,'team']]){
  await rows("insert into public.wods(id,name,format,is_published,is_archived,timer_settings) values($1,'Test','For Time',true,false,$2)",[id,{workout_schema:{wod_engine:{participation},items:[{exercise_name:'Test',exercise_id:uuid(60),reps:8}],group_calorie_battle:{version:1,mode:'partner_rep_triggered',turns_per_team:4,floor_rounds_per_turn:2,teams:[{},{}]}}}])
 }
 const create=async(user,wod=wPartner,participants=2,balance=null)=>{
  await root()
  const result={elapsed_seconds:1200}
  if(wod===wBattle)result.group_calorie_battle={version:2,own_slot:'A',unit:'cal',participant_count:participants,team_machine_calories:participants===2?[11,22]:[11,22,33,44],team_totals:participants===2?[33]:[33,77],own_floor_rounds:4,floor_counts:participants===2?[8]:[8,8]}
  if(balance)result.group_calorie_battle.calorie_balance=balance
  return scalar("insert into public.workout_logs(member_id,title,save_token,source_wod_id,workout_date,rounds,format,result_data,note) values($1,'Test',$2,$3,'2026-12-20',4,'For Time',$4,'Private') returning id",[user,randomUUID(),wod,result])
 }
 const send=async(user,log,to,kind='send')=>{await actor(user);return scalar('select gg_partner_private.'+kind+'($1,$2)',[log,to])}
 const decide=async(user,offer,yes,battle=false)=>{await actor(user);return scalar('select public.partner_log_decide($1,$2,$3)',[offer,yes,{status:'completed',rounds:4,note:'Personal',...(battle&&{confirm_floor:true})}])}

 const balance={version:1,reference_seconds:330,bike_cal_per_min:15,row_cal_per_min:12,correction_percent:125,
  rounds_per_phase:4,elapsed_seconds:1200,swap_seconds:650,round_end_seconds:[[150,300,450,600,750,900,1050,1200]]}
 const valid=await create(h,wBattle,2,balance)
 const offer=await send(h,valid,p,'send_battle')
 await root()
 const draft=await scalar("select personal_draft from gg_partner_private.offers where id=$1",[offer])
 assert.deepEqual(draft.group_calorie_battle.calorie_balance,balance)
 assert.equal(draft.group_calorie_battle.own_slot,'B')
 const receipt=await decide(p,offer,true,true)
 const r=await scalar("select result_data from public.workout_logs where id=$1",[receipt])
 assert.deepEqual(r.group_calorie_battle.calorie_balance,balance)
 pass('shared receipt gets identical timing snapshot with flipped own slot')
 await actor(p)
 await assert.rejects(rows("select public.correct_battle_machines($1,now(),$2)",[receipt,[22,33]]))
 await actor(h)
 const expected=await scalar("select updated_at from public.workout_logs where id=$1",[valid])
 const edited=await scalar("select public.correct_battle_machines($1,$2,$3)",[valid,expected,[44,55]])
 assert.deepEqual(edited.result_data.group_calorie_battle.calorie_balance,balance)
 assert.deepEqual(edited.result_data.group_calorie_battle.team_totals,[99])
 await actor(p)
 const editedReceipt=await scalar("select result_data from public.workout_logs where id=$1",[receipt])
 assert.deepEqual(editedReceipt.group_calorie_battle.team_totals,[99])
 assert.deepEqual(editedReceipt.group_calorie_battle.calorie_balance,balance)
 pass('raw machine correction preserves exact calibration and round times for both participants')
 for(const bad of [
  {...balance,secret:'Not a permitted field'},
  {...balance,bike_cal_per_min:0},
  {...balance,reference_seconds:'330'},
  {...balance,round_end_seconds:[[150,300,450]]},
  {...balance,round_end_seconds:[[150,300,450,600,600,900,1050,1200]]},
  {...balance,swap_seconds:500},
  {...balance,elapsed_seconds:1201},
  {...balance,round_end_seconds:[[0,300,450,600,750,900,1050,1200]]},
  {...balance,round_end_seconds:[[150,300,450,600,750,900,1050,1201]]}
 ]){
  const invalid=await create(h,wBattle,2,bad)
  await assert.rejects(send(h,invalid,p,'send_battle'))
  await root()
  assert.equal(await scalar("select count(*)::int from gg_partner_private.offers where host_log_id=$1",[invalid]),0)
 }
 pass('invalid, mismatched, zero or nonnumeric timings cannot enter a partner receipt')
 const legacy=await create(h,wBattle)
 const legacyOffer=await send(h,legacy,p,'send_battle')
 const legacyReceipt=await decide(p,legacyOffer,true,true)
 const old=await scalar("select result_data from public.workout_logs where id=$1",[legacyReceipt])
 assert.equal(old.group_calorie_battle.calorie_balance,undefined)
 assert.deepEqual(old.group_calorie_battle.team_totals,[33])
 pass('legacy receipt retains raw totals without invented round times')
 await actor(z)
 await assert.rejects(rows("select gg_partner_private.send_battle($1,$2)",[valid,p]))
 await assert.rejects(rows("select gg_partner_private.validate_calorie_balance($1,$2,2,1200)",[balance,[8]]))
 await actor(null,'anon')
 await assert.rejects(rows("select gg_partner_private.validate_calorie_balance($1,$2,2,1200)",[balance,[8]]))
 pass('unrelated and anonymous callers cannot access private timing validator or send other workouts')
 console.log(passed,'checks passed')
}catch(e){console.error(e.message,e.where,e.stack?.slice(0,500));process.exitCode=1}
await db.close()
