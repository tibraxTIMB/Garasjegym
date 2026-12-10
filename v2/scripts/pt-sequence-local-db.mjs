// Local Chromium fixture bridge. No HTTP, credentials, or hosted database access.
import {readFileSync,readdirSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=process.env.GG_SUPABASE_ROOT
const module=process.env.PGLITE_MODULE
if(!root||!module)throw Error('Provide local GG_SUPABASE_ROOT and PGLITE_MODULE paths.')
const {PGlite}=await import(pathToFileURL(resolve(module)).href)
const db=new PGlite()
const read=file=>readFileSync(resolve(root,file),'utf8')
const rows=(sql,args=[])=>db.query(sql,args).then(result=>result.rows)
const one=(sql,args)=>rows(sql,args).then(result=>result[0])
const mockId=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const PT=mockId(201), MEMBER=mockId(202), ADMIN=mockId(210), WOD=mockId(205)
let io
const output=value=>process.stdout.write(JSON.stringify(value)+'\n')

async function session(actor,fn) {
 await db.exec('begin')
 try {
  await db.exec('set local role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[actor,JSON.stringify({sub:actor,role:'authenticated'})])
  const result=await fn()
  await db.exec('commit')
  return result
 } catch(error){
  await db.exec('rollback')
  throw error
 }
}

try {
 await db.exec(`create role authenticated nologin; create role anon nologin; create role service_role nologin bypassrls;
 create schema auth; grant usage on schema auth to anon,authenticated,service_role;
 create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb, created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select current_setting('role',true)$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('sub',auth.uid(),'role',auth.role())$$;`)
 await db.exec(read('test-fixtures/migrations/20261116225942_baseline_from_production_schema_no_data.sql'))
 const migrations=readdirSync(resolve(root,'migrations')).sort()
 for (const file of migrations) await db.exec(read('migrations/'+file))
 const candidate=process.env.GG_PT_REVIEW_BASELINE!=='1'
 if(candidate) await db.exec(read('candidates/pt_sequence_partial_review.sql'))
 for(const [i,actor] of [ADMIN,PT,MEMBER].entries()){
  await db.query("insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values($1,$2,'{}','{}')",[actor,`audit${i}@example.invalid`])
  await db.query("update public.profiles set role=$1,active=true,membership_status='approved' where id=$2",[actor===ADMIN?'admin':'member',actor])
 }
 await db.query('insert into public.pt_coaches(user_id,created_by) values ($1,$2)',[PT,ADMIN])
 await db.query('insert into public.pt_client_assignments(member_id,coach_user_id,assigned_by) values ($1,$2,$3)',[MEMBER,PT,ADMIN])
 await db.query('insert into public.wods(id,name,created_by) values ($1,$2,$3)',[WOD,'Syntetisk styrke-AMRAP',ADMIN])
 const exercise=(await one("select id from public.exercises where name='Kettlebell Swing' order by id limit 1"))?.id
 if(!exercise)throw Error('The checked-in exercise catalogue must contain Kettlebell Swing')
 const plan=await session(PT,async()=>{
  const data={title:'Syntetisk introkurs',client_id:MEMBER,program_type:'intro'}
  const items=['Syntetisk flyttbar planøkt','Syntetisk neste steg'].map((title,i)=>({title,sequence_no:i+1,wod_id:WOD}))
  return (await one("select public.create_pt_flow_program_with_sessions($1::jsonb,$2::jsonb,'sequence',false) as id",[JSON.stringify(data),JSON.stringify(items)])).id
 })
 const [first,next]=await session(MEMBER,()=>rows('select id from public.pt_program_sessions where program_id=$1 order by sequence_no',[plan])).then(list=>list.map(row=>row.id))
 if(!first||!next)throw Error('Two sequenced slots required')
 output({ok:true,plan,first,next,exercise,migrations:migrations.length,candidate})
 io=createInterface({input:process.stdin})
 for await(const line of io) {
  try {
   const query=JSON.parse(line)
   let value
   if(query.op==='can-start'&&[first,next].includes(query.session)){
    value=await session(MEMBER,()=>one('select public.pt_flow_can_start($1) as ready',[query.session])).then(row=>row.ready)
   } else if(query.op==='save'&&query.session===first&&query.payload?.member_id===MEMBER&&query.payload?.source_wod_id===WOD){
    value=await session(MEMBER,()=>one('select public.save_workout_with_pt_links($1::jsonb,null,$2) as id',[JSON.stringify(query.payload),first])).then(row=>row.id)
   } else if(query.op==='review'&&query.session===first&&query.program===plan){
    value=await session(PT,()=>one('update public.pt_program_sessions set flow_approved=true where id=$1 and program_id=$2 and status=\'completed\' and flow_requires_approval=true and flow_approved=false and archived_at is null returning id',[first,plan]))
   } else if(query.op==='read'){
    value=await session(MEMBER,async()=>{
     const slots=await rows('select id,status,workout_log_id,flow_requires_approval,flow_approved from public.pt_program_sessions where program_id=$1 order by sequence_no',[plan])
     const log=slots[0].workout_log_id?await one('select id,member_id,source_wod_id,result_data from public.workout_logs where id=$1',[slots[0].workout_log_id]):null
     return {slots,log}
    })
   } else throw Error('Unexpected fixture command or identity.')
   output({ok:true,value})
  } catch(error){output({ok:false,error:error.message})}
 }
} finally{
 io?.close()
 await db.close()
}
