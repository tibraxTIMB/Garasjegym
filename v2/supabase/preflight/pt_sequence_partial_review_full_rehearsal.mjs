// Isolated only: PGlite's default in-memory constructor cannot contact Supabase.
import {pathToFileURL} from 'node:url';
import path from 'node:path';
if(!process.env.PGLITE_MODULE||!process.env.GG_SUPABASE_ROOT)
 throw new Error('Set PGLITE_MODULE and GG_SUPABASE_ROOT to absolute local paths')
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=pathToFileURL(path.resolve(process.env.GG_SUPABASE_ROOT)+path.sep)
const read=f=>fs.readFileSync(new URL(f,base),'utf8')
const files=fs.readdirSync(new URL('migrations/',base)).sort()
const db=new PGlite()
try {
 await db.exec(`create role authenticated nologin; create role anon nologin; create role service_role nologin bypassrls;
 create schema auth; grant usage on schema auth to anon,authenticated,service_role;
 create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb, created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select current_setting('role',true)$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('sub',auth.uid(),'role',auth.role())$$;`);
 await db.exec(read('test-fixtures/migrations/20261116225942_baseline_from_production_schema_no_data.sql'));
 for(const file of files) {
  try {await db.exec(read('migrations/'+file));console.log('OK '+file)}
  catch(e){throw new Error('FAIL '+file+' '+e.code+' '+e.message)}
 }
 console.log('DATABASE '+(await db.query('show server_version')).rows[0].server_version)
 const [admin,coach,member,wod]=[1,2,3,4].map(n=>'f3100000-0000-4000-8000-00000000000'+n)
 const session=async(who,fn)=>{
  await db.exec('begin')
  try{
   await db.exec('set local role authenticated')
   await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[who,JSON.stringify({sub:who,role:'authenticated'})])
   const r=await fn(); await db.exec('commit'); return r
  }catch(e){await db.exec('rollback');throw e}
 }
 for(const [i,who] of [admin,coach,member].entries()){
  await db.query("insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values ($1,$2,'{}','{}')",[who,`test${i}@example.invalid`])
  await db.query("update public.profiles set role=$1,active=true,membership_status='approved' where id=$2",[who===admin?'admin':'member',who])
 }
 await db.query('insert into public.pt_coaches(user_id,created_by) values ($1,$2)',[coach,admin])
 await db.query('insert into public.pt_client_assignments(member_id,coach_user_id,assigned_by) values ($1,$2,$3)',[member,coach,admin])
 await db.query("insert into public.wods(id,name,created_by) values ($1,'Synthetic progression preparation',$2)",[wod,admin])
 const row=async(sql,args=[]) => (await db.query(sql,args)).rows[0]
 const ready=id=>row('select public.pt_flow_can_start($1) as ready',[id]).then(r=>r.ready)
 const guardDef=await row("select pg_get_functiondef('app_private.pt_flow_session_guard()'::regprocedure) as ddl")
 const receipts=[]
 for(const [i,test] of [
  {label:'baseline partial',outcome:'incomplete',completed:false,expectReady:true},
  {label:'candidate partial',outcome:'incomplete',completed:false,expectReady:false},
  {label:'candidate time cap',outcome:'time_cap',completed:false,expectReady:false},
  {label:'candidate abort',outcome:'aborted',completed:false,expectReady:false},
  {label:'candidate full',outcome:'completed',completed:true,expectReady:true},
  {label:'candidate legacy',expectReady:true},
  {label:'candidate open plan',mode:'open',outcome:'incomplete',completed:false,expectReady:true},
  {label:'rollback partial restores original semantics',rollback:true,outcome:'incomplete',completed:false,expectReady:true}
 ].entries()){
  const mode=test.mode??'sequence'
  if(i===1)await db.exec(read('candidates/pt_sequence_partial_review.sql'))
  if(test.rollback)await db.exec(guardDef.ddl)
  const program=await session(coach,async()=> {
   assert.equal((await row('select app_private.is_pt_coach_for_member($1) as own',[member])).own,true)
   return (await row("select public.create_pt_flow_program_with_sessions($1::jsonb,$2::jsonb,$3,false) as id",[
    JSON.stringify({title:'Synthetic plan '+i,client_id:member,program_type:'training_plan'}),
    JSON.stringify([1,2].map(n=>({title:'Synthetic step '+n,sequence_no:n,wod_id:wod}))),mode
   ])).id
  })
  const [first,next]=await session(member,async()=> (await db.query('select id from public.pt_program_sessions where program_id=$1 order by sequence_no',[program])).rows.map(r=>r.id))
  assert.equal(await session(member,()=>ready(first)),true)
  assert.equal(await session(member,()=>ready(next)),mode==='open')
  const token='f3100000-0000-4000-9000-00000000000'+(i+1)
  const data=test.outcome?{completed:test.completed,completion_status:test.outcome, elapsed_seconds:test.completed?300:16}:{}
  if(test.outcome==='time_cap')data.time_cap_reached=true
  const payload={save_token:token,source_wod_id:wod,title:'Synthetic receipt', format:'Styrke',result_data:data,exercises:[{exercise_name:'Front Squat',sets:[{reps:6,load_kg:25}]}]}
  const save=()=>row('select public.save_workout_with_pt_links($1::jsonb,null,$2) as id',[JSON.stringify(payload),first]).then(r=>r.id)
  const receipt=await session(member,save)
  assert.equal(await session(member,save),receipt)
  const check=()=>session(member,async()=>{
   const s=await row('select status,workout_log_id,flow_requires_approval,flow_approved from public.pt_program_sessions where id=$1',[first])
   const w=await row('select member_id,source_wod_id,result_data from public.workout_logs where id=$1',[receipt])
   assert.deepEqual(w,{member_id:member,source_wod_id:wod,result_data:data})
   assert.equal((await row('select count(*)::int as n from public.workout_logs where save_token=$1',[token])).n,1)
   const sets=(await db.query('select ws.reps::int,ws.load_kg::int from public.workout_sets ws join public.workout_exercises we on we.id=ws.workout_exercise_id where we.workout_log_id=$1',[receipt])).rows
   assert.deepEqual(sets,[{reps:6,load_kg:25}])
   return {s,ready:await ready(next)}
  })
  assert.deepEqual(await check(),{s:{status:'completed',workout_log_id:receipt,flow_requires_approval:!test.expectReady,flow_approved:false},ready:test.expectReady})
  if(!test.expectReady){
   assert.equal(await session(coach,async()=>(await row('update public.pt_program_sessions set flow_approved=true where id=$1 and program_id=$2 returning id',[first,program])).id),first)
   assert.deepEqual(await check(),{s:{status:'completed',workout_log_id:receipt,flow_requires_approval:true,flow_approved:true},ready:true})
  }
  await session(coach,()=>db.query("select public.archive_pt_program($1)",[program]))
  receipts.push({receipt,data})
  console.log('PASS '+test.label+'; fresh member read, actual atomic result/sets, one retry receipt, next slot and review state')
 }
 for(const prior of receipts)assert.deepEqual(await row('select id as receipt,result_data as data from public.workout_logs where id=$1',[prior.receipt]),prior)
 console.log('PASS exact historic log data preserved across candidate and rollback')
} catch(e){console.error(e.code??e.name,e.message);process.exitCode=1} finally {await db.close()}
