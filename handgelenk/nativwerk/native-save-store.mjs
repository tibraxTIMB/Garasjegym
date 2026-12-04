// Local SQLite reference for the transaction contract; NOT a production GG database.
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
export function openNativeSaveStore(path){
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS fixture_logs(id TEXT PRIMARY KEY,owner TEXT NOT NULL,token TEXT NOT NULL,payload TEXT NOT NULL,UNIQUE(owner,token));
 CREATE TABLE IF NOT EXISTS native_links(owner TEXT NOT NULL,activity TEXT NOT NULL,attempt TEXT NOT NULL,digest TEXT NOT NULL,log_id TEXT NOT NULL REFERENCES fixture_logs(id),PRIMARY KEY(owner,activity),UNIQUE(owner,attempt));`)
 return {
  close:()=>db.close(),
  saveNativeWorkoutAtomic(r){
   db.exec('BEGIN IMMEDIATE')
   try{
    const links=db.prepare('SELECT * FROM native_links WHERE owner=? AND (activity=? OR attempt=?)').all(r.ownerId,r.activityId,r.attemptId)
    let result
    if(links.length){
     const a=links[0]
     result=links.length===1&&a.activity===r.activityId&&a.attempt===r.attemptId&&a.digest===r.digest?{status:'already-saved',logId:a.log_id}:{status:'conflict'}
    }else if(db.prepare('SELECT id FROM fixture_logs WHERE owner=? AND token=?').get(r.ownerId,r.saveToken)){
     result={status:'review-required'}
    }else{
     // Existing log with same Garmin activity or native start may be an old
     // HANDGELENK import. Never automatically overwrite or merge it.
     const start=r.payload.result_data.garmin_native.start_epoch
     const old=db.prepare(`SELECT id FROM fixture_logs WHERE owner=? AND (json_extract(payload,'$.result_data.garmin_native.activity_id')=? OR json_extract(payload,'$.result_data.native_recording.start_epoch') BETWEEN ? AND ?) LIMIT 1`).get(r.ownerId,r.activityId,start-15,start+15)
     if(old)result={status:'review-required'}
     else{
      const id=randomUUID()
      db.prepare('INSERT INTO fixture_logs VALUES (?,?,?,?)').run(id,r.ownerId,r.saveToken,JSON.stringify(r.payload))
      db.prepare('INSERT INTO native_links VALUES (?,?,?,?,?)').run(r.ownerId,r.activityId,r.attemptId,r.digest,id)
      result={status:'saved',logId:id}
     }
    }
    db.exec('COMMIT');return result
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  count:()=>db.prepare('SELECT count(*) n FROM fixture_logs').get().n
 }
}
