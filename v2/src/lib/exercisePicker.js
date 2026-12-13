export const PICKER_EQUIPMENT=[['all','Alt utstyr'],['kettlebell','Kettlebell'],['stong','Vektstong'],['plate','Skiver'],['medisinball','Medball'],['dip','Dipsstativ'],['pullup','Pull-up'],['box','Boks'],['manual','Manualar'],['kroppsvekt','Kroppsvekt / matte'],['bench','Benk / stol'],['rope','Hoppetau'],['rings','Ringar'],['abwheel','Ab wheel'],['trx','TRX'],['strikk','Strikk'],['romaskin','Romaskin'],['apparat','Andre apparat'],['running','Løping'],['other','Anna utstyr']]
const patterns={kettlebell:/kettlebell|\bkb\b/,stong:/vektstong|vektstang|barbell|\bstong\b|\bstang\b|landmine|ez.bar/,plate:/vektskiv|bumper|\bplate\b|\bskiver?\b/,medisinball:/medisinball|medicine.ball|medball|wall.ball/,dip:/dip[ps]*|parallett/,pullup:/pull.up|chin.up|toes.to.bar|hanging|dead.hang|active.hang|flexed.arm.hang|scapular.pull/,box:/box|kasse|boks/,manual:/manual|dumbbell|\bdb\b/,kroppsvekt:/kroppsvekt|bodyweight|matte|\bvegg\b|dørkarm|\bingen\b/,bench:/benk|bench|\bstol\b|chair/,rope:/hoppetau|jump.rope|double.under|single.under/,rings:/ringar|rings|ring.row|ring.dip|ring.muscle.up/,abwheel:/ab.wheel/,running:/\bløping\b|\brunning\b|\bjogging\b|^run$/,trx:/trx|slynge/,strikk:/strikk|band/,romaskin:/romaskin|rowing|rowerg|concept.?2/,apparat:/apparat|ski.?erg|bike|sykkel|ergometer|kabel|cable|beinpress|leg.press/}
export function matchesPickerEquipment(ex={},key='all'){
 if(key==='all')return true
 if(key==='other')return !PICKER_EQUIPMENT.some(([id])=>id!=='all'&&id!=='other'&&matchesPickerEquipment(ex,id))
 const name=String(ex.name||ex.exercise_name||'').toLowerCase(),equipment=String(ex.equipment||'').toLowerCase()
 // Distinguish a pull-up bar from a barbell; distinguish bumper plates from barbell accessories.
 if(key==='bench'&&/bench leg raise|beinhev.*benk/.test(name))return true
 if(key==='rings'&&/stativ\/ringar/.test(equipment)&&/^dips?$/.test(name))return true
 if(key==='stong'&&/pull.up|chin.up/.test(equipment))return /barbell|vektstong|vektstang/.test(equipment)
 if(key==='plate')return patterns.plate.test(name)||(!patterns.stong.test(equipment)&&patterns.plate.test(equipment))
 return !!patterns[key]?.test(equipment+' '+name)
}
export function pickerSearchMatch(ex={},query=''){
 const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim()
 const hay=norm([ex.name,ex.exercise_name,ex.category,ex.equipment,ex.body_area,ex.description].filter(Boolean).join(' '))
 return norm(query).split(/\s+/).filter(Boolean).every(token=>hay.includes(token))
}
export function pickerRecentKey(owner){return owner?'gg:exercise-picker:recent:'+owner:null}
export function readPickerRecent(owner,storage){try{const key=pickerRecentKey(owner);if(!key)return [];const list=JSON.parse((storage||globalThis.localStorage).getItem(key)||'[]');return Array.isArray(list)?list.filter(x=>typeof x==='string').slice(0,30):[]}catch{return []}}
export function rememberPickerRecent(owner,name,storage){if(!owner||!name)return [];const next=[name,...readPickerRecent(owner,storage).filter(x=>x!==name)].slice(0,30);try{(storage||globalThis.localStorage).setItem(pickerRecentKey(owner),JSON.stringify(next))}catch{}return next}
export function pickerViewMatch(ex,view,favorites=[],recent=[]){return view==='favorites'?favorites.includes(ex.name):view==='recent'?recent.includes(ex.name):true}

/** Shared compact picker: no hard result ceiling; only eligible records. */
export function directPickerResults(catalogue,{query='',equipment='all',view='all',favorites=[],recent=[],replacement=false}={}){
 const seen=new Set(),names=new Set()
 return (catalogue||[]).filter(ex=>{
  if(!ex||ex.is_active===false||!ex.name||(replacement&&(!ex.id||ex.is_complex||ex.is_rest)))return false
  const id=ex.id??ex.name
  const name=String(ex.name).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
  if(seen.has(id)||names.has(name))return false
  seen.add(id);names.add(name)
  return pickerSearchMatch(ex,query)&&matchesPickerEquipment(ex,equipment)&&pickerViewMatch(ex,view,favorites,recent)
 }).sort((a,b)=>view==='recent'?recent.indexOf(a.name)-recent.indexOf(b.name):a.name.localeCompare(b.name,'nn'))
}
