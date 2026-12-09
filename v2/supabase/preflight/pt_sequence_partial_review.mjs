import {pathToFileURL,fileURLToPath} from 'node:url'
if(!process.env.PGLITE_MODULE)throw Error('Set PGLITE_MODULE to the installed PGlite dist/index.js file')
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href)
import fs from 'node:fs'
import assert from 'node:assert/strict'
const base=fileURLToPath(new URL('./',import.meta.url))
const read=p=>fs.readFileSync(p,'utf8').split('\n').filter(l=>!l.startsWith('\\')).join('\n')
const member='00000000-0000-4000-8000-000000000001', coach='00000000-0000-4000-8000-000000000002'
const program='10000000-0000-4000-8000-000000000001', first='20000000-0000-4000-8000-000000000001', next='20000000-0000-4000-8000-000000000002'
const log='40000000-0000-4000-8000-000000000001', wod='30000000-0000-4000-8000-000000000001'
const args=data=>[JSON.stringify({id:log,source_wod_id:wod,result_data:data}),first]
const cases=[
 ['baseline partial','sequence',{completed:false,completion_status:'incomplete',elapsed_seconds:16},true,false],
 ['partial','sequence',{completed:false,completion_status:'incomplete',elapsed_seconds:16},false,true],
 ['abort','sequence',{completion_status:'aborted'},false,true],
 ['cap','sequence',{completed:true,completion_status:'time_cap',time_cap_reached:true},false,true],
 ['full','sequence',{completed:true,completion_status:'completed'},true,true],
 ['older unknown','sequence',{},true,true],
 ['no sequence','open',{completed:false,completion_status:'incomplete',elapsed_seconds:16},true,true]
]
const db=new PGlite()
try {
 await db.exec(read(base+'pt_flow_fixture.sql'))
 await db.exec(read(base+'pt_flow_unlock_candidate.sql'))
 await db.exec(`alter table public.workout_logs add column result_data jsonb;
 create or replace function public.save_workout_atomic(p_workout jsonb) returns uuid language plpgsql as $$
 declare v_id uuid:=(p_workout->>'id')::uuid;
 begin
 insert into public.workout_logs(id,member_id,source_wod_id,result_data)
 values(v_id,auth.uid(),nullif(p_workout->>'source_wod_id','')::uuid,p_workout->'result_data') on conflict(id) do nothing;
 return v_id;
 end;$$;`)
 for(const [label,mode,data,allowed,usePatch] of cases) {
  await db.exec('begin')
  try {
   if(usePatch)await db.exec(read(base+'../candidates/pt_sequence_partial_review.sql'))
   await db.exec('set local role authenticated')
   await db.query("select set_config('request.jwt.claim.sub',$1,true)",[coach])
   await db.query('update public.pt_programs set flow_unlock_mode=$1 where id=$2',[mode,program])
   await db.query("select set_config('request.jwt.claim.sub',$1,true)",[member])
   const start=async()=> (await db.query('select public.pt_flow_can_start($1) as ok',[next])).rows[0].ok
   const save=async()=> (await db.query('select public.save_workout_with_pt_links($1::jsonb,null,$2) as id',args(data))).rows[0].id
   if(mode==='sequence')assert.equal(await start(),false)
   assert.equal(await save(),log)
   assert.equal(await start(),allowed)
   const before=(await db.query('select status,workout_log_id,flow_requires_approval,flow_approved from public.pt_program_sessions where id=$1',[first])).rows[0]
   assert.deepEqual(before,{status:'completed',workout_log_id:log,flow_requires_approval:!allowed,flow_approved:false})
   assert.equal(await save(),log)
   assert.equal((await db.query('select count(*)::int as count from public.workout_logs where id=$1',[log])).rows[0].count,1)
   assert.deepEqual((await db.query('select result_data from public.workout_logs where id=$1',[log])).rows[0].result_data,data)
   if(!allowed) {
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[coach])
    const approval=await db.query('update public.pt_program_sessions set flow_approved=true where id=$1 and flow_requires_approval and not flow_approved returning workout_log_id',[first])
    assert.equal(approval.rows[0].workout_log_id,log)
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[member])
    assert.equal(await start(),true)
   }
   console.log(label+': '+(allowed?'available':'must be reviewed')+'; original receipt and one linked log retained'+(!allowed?'; coach approval then opens next':''))
  } finally {await db.exec('rollback')}
 }
} finally {await db.close()}
