import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,unlinkSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {fingerprint} from './e03-e06-sync.mjs'

// Single installation/account ledger. A second process cannot write concurrently.
// A stale process lock is deliberately NOT recovered automatically.
export function openJournal(root,account){
 mkdirSync(root,{recursive:true,mode:0o700})
 const ledger=join(root,'ledger-'+fingerprint(account)+'.json')
 const lock=ledger+'.lock',fd=openSync(lock,'wx',0o600)
 writeFileSync(fd,String(process.pid));fsyncSync(fd);closeSync(fd)
 let closed=false
 const read=()=>{if(closed)throw Error('Journal closed');return existsSync(ledger)?JSON.parse(readFileSync(ledger,'utf8')):[]}
 const persist=rows=>{
  const tmp=ledger+'.'+randomBytes(8).toString('hex')+'.tmp',out=openSync(tmp,'wx',0o600)
  try{writeFileSync(out,JSON.stringify(rows,null,2));fsyncSync(out)}finally{closeSync(out)}
  renameSync(tmp,ledger)
  // POSIX directory fsync, Windows does not support directory handles in Node.
  if(process.platform!=='win32'){const d=openSync(root,'r');try{fsyncSync(d)}finally{closeSync(d)}}
 }
 return {
  lookup(logId,activityId){return read().find(r=>r.logId===logId||r.activityId===activityId)??null},
  reserve(entry){const rows=read();if(rows.some(r=>r.logId===entry.logId||r.activityId===entry.activityId))return false;persist([...rows,entry]);return true},
  finish(entry,status){const rows=read(),i=rows.findIndex(r=>r.logId===entry.logId&&r.activityId===entry.activityId&&r.approval===entry.approval);if(i<0)throw Error('Journal entry missing');rows[i]={...rows[i],status};persist(rows)},
  close(){if(!closed){closed=true;unlinkSync(lock)}}
 }
}
