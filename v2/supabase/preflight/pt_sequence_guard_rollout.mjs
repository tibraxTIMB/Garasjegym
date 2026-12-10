import {pathToFileURL} from "node:url"
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href)
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const audits=fileURLToPath(new URL('../candidates/rollout/',import.meta.url))
const read=(folder,file)=>readFileSync(folder+'/'+file,'utf8')
const db=new PGlite()
await db.exec(`create role authenticated nologin; create role anon nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth to anon,authenticated,service_role;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select current_setting('role',true)$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('sub',auth.uid(),'role',auth.role())$$;`)
await db.exec(read(root,'test-fixtures/migrations/20261116225942_baseline_from_production_schema_no_data.sql'))
for(const file of readdirSync(root+'/migrations').sort()) await db.exec(read(root,'migrations/'+file))
const info=async()=> (await db.query(`select p.oid,p.pronamespace,p.proowner,p.proacl,p.proconfig,p.prosecdef,md5(p.prosrc) as fingerprint,
 (select md5(pg_get_triggerdef(t.oid)) from pg_trigger t where tgfoid=p.oid and tgname='pt_flow_session_guard') as binding
 from pg_proc p where p.oid='app_private.pt_flow_session_guard()'::regprocedure`)).rows[0]
const old=await info()
const forward=read(audits,'20261210044346_pt_sequence_partial_review.sql'), restore=read(audits,'restore_pt_sequence_partial_review.sql')
async function rejects(sql){
 try{await assert.rejects(db.exec(sql),/does not match the reviewed version/)}
 finally{await db.exec('rollback')}
}
await rejects(restore); assert.deepEqual(await info(),old)
await db.exec(forward)
const next=await info()
assert.notEqual(next.fingerprint,old.fingerprint);assert.deepEqual({...next,fingerprint:old.fingerprint},old)
await rejects(forward); assert.deepEqual(await info(),next)
await db.exec(restore); assert.deepEqual(await info(),old)
console.log('PASS guarded forward and exact restore; same trigger, owner, privileges and role mode')
console.log('PASS wrong starting version and second application refused without a schema change')
await db.close()
