import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {changeGroupBooking,classEnrollmentOpen} from '../src/lib/groupBooking.js'

const id='member-own', item={id:'group-a',published:true,starts_at:'2099-01-01T12:00:00Z'}
const booking={id:'booking-a',class_id:item.id,member_id:id,status:'confirmed'}
const enrolled=(booking_status='confirmed')=>[{booking_id:booking.id,booking_status}]
const cancelled=[{...booking,status:'cancelled'}]

function harness({rpc,cancellation,actor=id,updateThrows=false}={}){
 const trace=[]
 const getUser=async()=>({data:{user:{id:actor}},error:null})
 const client={auth:{getUser},rpc:async(...args)=>{trace.push(['rpc',...args]);return rpc},from(table){
  const q={update(patch){trace.push(['update',table,patch]);return q},eq(field,value){trace.push(['eq',field,value]);return q},async select(fields){trace.push(['select',fields]);if(updateThrows)throw Error('network');return cancellation}}
  return q
 }}
 return {trace,run:opts=>changeGroupBooking({client,memberId:id,item,booking,refresh:async()=>{trace.push(['refresh'])},...opts})}
}

test('tracked RPC returns one booking id and exactly confirmed/waitlist; notices follow real results',async()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261119160431_fix_book_class_row_lock_security.sql',import.meta.url),'utf8')
 assert.match(sql,/returns table\(booking_id uuid, booking_status text\)/i)
 assert.match(sql,/'confirmed' else 'waitlist'/)
 for (const [status,match] of [['confirmed',/Du er påmeld/],['waitlist',/venteliste.*automatisk plass/]]){
  const {trace,run}=harness({rpc:{data:enrolled(status),error:null}})
  assert.match((await run({action:'book'})).notice,match)
  assert.deepEqual(trace,[['rpc','book_class',{p_class_id:item.id}],['refresh']])
 }
})

test('empty, malformed, multiple or unsupported enrollment receipts never imply success',async()=>{
 for(const data of [null,[],{},[{}],enrolled('pending'),[{booking_status:'confirmed'}],[...enrolled(),...enrolled('waitlist')],enrolled()[0]]){
  const {trace,run}=harness({rpc:{data,error:null}})
  const result=await run({action:'book'})
  assert.equal(result.notice,'')
  assert.match(result.error,/Kunne ikkje stadfesta påmeldinga/)
  assert.deepEqual(trace,[['rpc','book_class',{p_class_id:item.id}],['refresh']])
 }
})

test('own cancellation expects one matching row and preserves waitlist wording',async()=>{
 for(const status of ['confirmed','pending','waitlist']){
  const {trace,run}=harness({cancellation:{data:cancelled,error:null}})
  const result=await run({action:'cancel',booking:{...booking,status}})
  assert.match(result.notice,status==='waitlist'?/fjerna frå ventelista/:/Påmeldinga er avbestilt/)
  assert.deepEqual(trace,[['update','class_bookings',{status:'cancelled'}],['eq','id',booking.id],['eq','class_id',item.id],['eq','member_id',id],['eq','status',status],['select','id,class_id,member_id,status'],['refresh']])
 }
})

test('RLS zero-row or stale status never announces cancellation; no silent retry',async()=>{
 for(const data of [null,[],[booking],[{...cancelled[0],member_id:'wrong'}],[...cancelled,...cancelled]]){
  const {trace,run}=harness({cancellation:{data,error:null}})
  const result=await run({action:'cancel'})
  assert.equal(result.notice,'')
  assert.match(result.error,/Kunne ikkje stadfesta avmeldinga/)
  assert.equal(trace.filter(i=>i[0]==='update').length,1)
  assert.deepEqual(trace.at(-1),['refresh'])
 }
 const {trace,run}=harness({updateThrows:true})
 assert.match((await run({action:'cancel'})).error,/Kunne ikkje stadfesta avmeldinga/)
 assert.equal(trace.filter(i=>i[0]==='update').length,1)
 assert.deepEqual(trace.at(-1),['refresh'])
})

test('does not write through mismatched auth, foreign/stale booking or closed class',async()=>{
 for(const opts of [{booking:{...booking,member_id:'wrong'}},{booking:{...booking,class_id:'wrong'}},{booking:{...booking,status:'cancelled'}},{item:{...item,cancelled_at:'2026-12-01'}},{item:{...item,published:false}},{item:{...item,starts_at:'2000-01-01T00:00:00Z'}}]){
  const {trace,run}=harness()
  assert.equal((await run({action:'cancel',...opts})).notice,'')
  assert.deepEqual(trace,[['refresh']])
 }
 const {trace,run}=harness({actor:'wrong'})
 assert.match((await run({action:'book'})).error,/Logg inn på nytt/)
 assert.deepEqual(trace,[])
 assert.equal(classEnrollmentOpen(item,Date.parse(item.starts_at)),false)
})
