// Disposable/local reference relay store. No production deployment.
import {DatabaseSync} from 'node:sqlite';
export function openDualwerkStore(path){
 const db=new DatabaseSync(path);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS dualwerk_owner(owner TEXT PRIMARY KEY, value TEXT NOT NULL)');
 return {close(){db.close()},mutate(owner,fn){
  if(typeof owner!=='string'||!owner)throw Error('Missing authenticated owner');
  db.exec('BEGIN IMMEDIATE');
  try{
   const prior=db.prepare('SELECT value FROM dualwerk_owner WHERE owner=?').get(owner);
   const {row,value}=fn(prior?JSON.parse(prior.value):null);
   if(row)db.prepare('INSERT INTO dualwerk_owner VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET value=excluded.value').run(owner,JSON.stringify(row));
   db.exec('COMMIT');return value;
  }catch(e){db.exec('ROLLBACK');throw e}
 }};
}
