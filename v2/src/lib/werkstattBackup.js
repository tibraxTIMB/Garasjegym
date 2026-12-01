// Portable, account-bound planning backup; no tokens, customer records or production writes.
import {readWodProject,saveWodProject} from './werkstattProduction.js'
import {readReleaseQueue,saveReleaseQueue} from './freigabe.js'
import {projectSnapshot,readProjects,persistProjects} from './meisterwerkProjects.js'
import {readPlanProject,savePlanProject} from './werkstattProjects.js'
const MAX_BYTES=9000000
const SPECS={
 wod:{prefix:'gg.werkstatt.wod-project.v1.',label:'WOD-prosjekt'},
 plan:{prefix:'gg.werkstatt.plan-project.v1.',label:'Aktiv plankladd'},
 archive:{prefix:'gg.werkstatt.projects.v2.',label:'Planprosjekt og revisjonar'},
 release:{prefix:'gg.werkstatt.freigabe.v1.',label:'Publiseringskø'}
}
export const backupSections=Object.entries(SPECS).map(([id,s])=>({id,label:s.label}))
function memory(raw,key){const m=new Map([[key,raw]]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
function normalized(actor,id,raw){
 const spec=SPECS[id];if(!spec||typeof raw!=='string'||raw.length>MAX_BYTES)throw Error('Ugyldig sikkerheitskopi.')
 const key=spec.prefix+actor,storage=memory(raw,key),doc=JSON.parse(raw)
 if(id==='wod'){const p=readWodProject(actor,storage);saveWodProject(actor,p,storage)}
 else if(id==='release'){const p=readReleaseQueue(actor,storage);saveReleaseQueue(actor,p,storage)}
 else if(id==='plan'){const p=readPlanProject(actor,storage);if(!p||!savePlanProject(actor,projectSnapshot(p),storage))throw Error('Ugyldig plankladd.')}
 else {
  if(doc?.version!==2||!Array.isArray(doc.projects)||doc.projects.length>20||doc.projects.some(p=>!p.id||!Array.isArray(p.rows)||p.rows.length>364||!Array.isArray(p.revisions)||p.revisions.length>12||p.revisions.some(r=>!Array.isArray(r.rows)||r.rows.length>364)))throw Error('Ugyldig prosjektarkiv.')
  const p=readProjects(actor,storage);if(p.projects.length!==doc.projects.length)throw Error('Prosjektarkivet kunne ikkje validerast.')
  persistProjects(actor,p,storage)
 }
 return storage.getItem(key)
}
export function exportPlanningBackup(actor,storage=globalThis.localStorage){
 if(!actor)throw Error('Konto manglar.')
 const sections={}
 for(const [id,s] of Object.entries(SPECS)){const raw=storage.getItem(s.prefix+actor);if(raw!==null)sections[id]=normalized(actor,id,raw)}
 const out=JSON.stringify({type:'garasjegym.werkstatt-planning-backup',version:1,actor,createdAt:new Date().toISOString(),sections})
 if(out.length>MAX_BYTES)throw Error('Kopien er for stor.')
 return out
}
export function inspectPlanningBackup(actor,raw,storage=globalThis.localStorage){
 if(!actor||typeof raw!=='string'||raw.length>MAX_BYTES)throw Error('Ugyldig eller for stor sikkerheitskopi.')
 const doc=JSON.parse(raw)
 if(doc.type!=='garasjegym.werkstatt-planning-backup'||doc.version!==1||doc.actor!==actor||!doc.sections||Array.isArray(doc.sections)||typeof doc.sections!=='object')throw Error('Kopien høyrer ikkje til denne kontoen eller har feil format.')
 const sections={}
 for(const [id,value] of Object.entries(doc.sections))sections[id]=normalized(actor,id,value)
 return {sections,items:Object.keys(sections).map(id=>({id,label:SPECS[id].label,available:storage.getItem(SPECS[id].prefix+actor)===null}))}
}
export function restorePlanningSection(actor,raw,id,storage=globalThis.localStorage){
 const check=inspectPlanningBackup(actor,raw,storage),item=check.items.find(x=>x.id===id)
 if(!item?.available)throw Error('Lokalt innhald finst eller delen manglar. Ingen overskriving.')
 const key=SPECS[id].prefix+actor
 // Recovered local review/receipt flags are historical; unsent WODs must be reviewed again.
 let value=check.sections[id]
 if(id==='wod'){const p=JSON.parse(value);p.entries=p.entries.map(e=>e.receipt?e:{...e,reviewed:false,validated:false});value=JSON.stringify(p)}
 if(storage.getItem(key)!==null)throw Error('Lokalt innhald finst. Ingen overskriving.')
 storage.setItem(key,value);if(storage.getItem(key)!==value)throw Error('Lagring ikkje stadfesta.')
 return true
}
