const builtins=new Set(['warmup','standard','benchmark','assessment','rehab','recovery','other','daily','main','flow_prep','flow_build','flow_recovery','custom'])
const key=value=>String(value??'').trim().toLocaleLowerCase('nb-NO')
const stored=w=>w?.timer_settings?.workout_schema?.library_category||(w?.category==='warmup'?'warmup':'standard')
export function libraryCategoryForEdit(w){const v=String(stored(w)).trim();return v==='daily'||v==='main'||!v?'standard':v==='custom'?'other':v}
export function savedLibraryCategories(wods=[],current=''){
 const map=new Map();const add=value=>{const v=String(value??'').trim(),k=key(v);if(k&&!builtins.has(k)&&!map.has(k))map.set(k,v)};
 add(current);for(const w of wods)if(!w.is_archived)add(stored(w));return [...map.values()].sort((a,b)=>a.localeCompare(b,'nb-NO'))
}
export function resolveLibraryCategory(selected,custom,options=[]){
 if(selected!=='custom')return selected;
 const name=String(custom??'').trim();if(!name)return 'other';const k=key(name);if(builtins.has(k))return k==='main'||k==='daily'?'standard':k==='custom'?'other':k;return options.find(v=>key(v)===k)||name;
}
