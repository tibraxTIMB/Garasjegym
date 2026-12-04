// Durable single-process SQLite reference store. Isolated test/server prototype.
// No member credentials or service role; a real scoped GG repository is still required.
import {DatabaseSync} from 'node:sqlite';
export function openBridgeStore(path){
 const db=new DatabaseSync(path);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS pair(k TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS device(k TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS plan(d TEXT,k TEXT,value TEXT NOT NULL,PRIMARY KEY(d,k)); CREATE TABLE IF NOT EXISTS attempt(d TEXT,k TEXT,digest TEXT NOT NULL,log_id TEXT,PRIMARY KEY(d,k)); CREATE TABLE IF NOT EXISTS native_launch(d TEXT,k TEXT,digest TEXT NOT NULL,value TEXT NOT NULL,PRIMARY KEY(d,k));');
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
 const get=(table,k)=>{const r=db.prepare('SELECT value FROM '+table+' WHERE k=?').get(k);return r?JSON.parse(r.value):null;};
 return {
 close(){db.close();},
 issuePair(k,v){db.prepare('INSERT INTO pair VALUES (?,?)').run(k,JSON.stringify(v));},
 consumePair(k,v){return tx(()=>{const p=get('pair',k);if(!p||p.expires<=v.now)return null;const d={...v,memberId:p.memberId};db.prepare('DELETE FROM pair WHERE k=?').run(k);db.prepare('INSERT INTO device VALUES (?,?)').run(v.tokenHash,JSON.stringify(d));return d;});},
 findDevice(k){return get('device',k);},
 listMemberDevices(memberId){
   return db.prepare("SELECT value FROM device WHERE json_extract(value,'$.memberId')=? ORDER BY json_extract(value,'$.now') DESC LIMIT 100").all(memberId).map(r=>JSON.parse(r.value));
 },
 revokeMemberDevice(memberId,id){return tx(()=>{
   const row=db.prepare("SELECT k,value FROM device WHERE json_extract(value,'$.memberId')=? AND json_extract(value,'$.id')=?").get(memberId,id);
   if(!row)return false;
   const d=JSON.parse(row.value);db.prepare('UPDATE device SET value=? WHERE k=?').run(JSON.stringify({...d,revoked:true}),row.k);return true;
 });},
 revoke(k){return tx(()=>{const d=get('device',k);if(d)db.prepare('UPDATE device SET value=? WHERE k=?').run(JSON.stringify({...d,revoked:true}),k);});},
 putPlan(d,k,p){db.prepare('INSERT OR REPLACE INTO plan VALUES (?,?,?)').run(d,k,JSON.stringify(p));},
 getPlan(d,k){const r=db.prepare('SELECT value FROM plan WHERE d=? AND k=?').get(d,k);return r?JSON.parse(r.value):null;},
 recordNativeLaunch(d,k,h,value){return tx(()=>{const r=db.prepare('SELECT digest FROM native_launch WHERE d=? AND k=?').get(d,k);if(r)return r.digest===h;db.prepare('INSERT INTO native_launch VALUES (?,?,?,?)').run(d,k,h,JSON.stringify(value));return true;});},
 getNativeLaunch(d,k){const r=db.prepare('SELECT value FROM native_launch WHERE d=? AND k=?').get(d,k);return r?JSON.parse(r.value):null;},
 claimAttempt(d,k,h){return tx(()=>{const r=db.prepare('SELECT digest,log_id FROM attempt WHERE d=? AND k=?').get(d,k);if(r)return r.digest===h?{digest:h,logId:r.log_id}:null;db.prepare('INSERT INTO attempt VALUES (?,?,?,NULL)').run(d,k,h);return {digest:h};});},
 ackAttempt(d,k,h,logId){return tx(()=>{const r=db.prepare('SELECT digest,log_id FROM attempt WHERE d=? AND k=?').get(d,k);if(!r||r.digest!==h||r.log_id&&r.log_id!==logId)throw Error('Conflicting acknowledgement');db.prepare('UPDATE attempt SET log_id=? WHERE d=? AND k=?').run(logId,d,k);});}
 };
}
