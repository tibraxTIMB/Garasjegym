// LIBRARIUM Kompakt: derive card information on read, never duplicate WOD data.
import {cardParts} from './wodCard.js'
import {muscleProfile} from './muscleProfile.js'
import shippedCatalogue from '../../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json' with {type:'json'}
const catalogKey=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ')
const knownGear=new Map()
for(const row of shippedCatalogue.exercises){
 const key=catalogKey(row.name)
 const gear=String(row.equipment||'').trim()
 if(!key||!gear)continue
 if(knownGear.has(key)&&knownGear.get(key)!==gear)knownGear.set(key,null)
 else if(!knownGear.has(key))knownGear.set(key,gear)
}
const gearFor=item=>String(item?.equipment||'').trim()||knownGear.get(catalogKey(item?.exercise_name||item?.name))||''

const unique=values=>[...new Set(values)]
const REGIONS=[['Bryst',['chest']],['Skuldrer',['frontDelts','sideDelts','rearDelts','rotatorCuff']],['Rygg',['lats','upperBack','lowerBack']],['Armar',['biceps','triceps','forearms']],['Kjerne',['abs','obliques']],['Hofte',['glutes','adductors','abductors','hipFlexors']],['Bein',['quads','hamstrings','calves']]]
const regions=muscles=>REGIONS.filter(([,keys])=>keys.some(k=>muscles.includes(k))).map(([label])=>label)
const GEAR=[
 ['bar','Vektstong',/^(vektstong|vektstang|stong|stang|barbell)$/i],
 ['db','Manualar',/^(manual(ar|er)?|dumbbells?)$/i],
 ['kb','Kettlebell',/^kettlebells?$/i],
 ['plate','Vektskive',/^(vektskiv[ea]|vektskiver|weight plates?|plates?)$/i],
 ['bike','Sykkel',/^(ergometersykkel|sykkel|bike erg|bike|airbike|spinningsykkel|sykkelrulle)$/i],
 ['row','Romaskin',/^(romaskin|rower|row erg)$/i],
 ['box','Plyoboks',/^(plyoboks|kasse|boks|box)$/i],
 ['ball','Medisinball',/^(medisinball|wall ball|medicine ball)$/i],
 ['bench','Benk',/^benk$/i],['rack','Rack',/^(rack|knebøystativ)$/i],
 ['dip','Dipsstativ',/^(stativ|dipsstativ)$/i],['rings','Ringar',/^(ringar|ringer|rings)$/i],
 ['pull','Pull-up-stong',/^(pull-up-stong|pull-up-stang|pull-up bar)$/i],
 ['rope','Hoppetau',/^(hoppetau|jump rope)$/i],['band','Strikk',/^(strikk|band)$/i],
 ['trx','TRX',/^trx$/i],['mat','Matte',/^matte$/i],['wall','Vegg / veggmål',/^(vegg|veggmål)$/i],
 ['stick','Pinne',/^(pinne|pvc)$/i],['ez','EZ-stong',/^(ez-stong|ez-stang|ez bar)$/i],
 ['landmine','Landmine',/^landmine$/i],['body','Kroppsvekt',/^kroppsvekt$/i]
]
function token(raw){const s=String(raw||'').trim();if(!s||/^(ingen|valfritt)$/i.test(s))return null;const hit=GEAR.find(([, , re])=>re.test(s));return hit?{key:hit[0],label:hit[1]}:{key:'other:'+s.toLowerCase(),label:s}}
export function compactGear(items=[],{expandAlternatives=false,includeBodyweight=false}={}){
 const result=new Map()
 const add=x=>{if(x&&!result.has(x.key))result.set(x.key,x)}
 for(const item of items){
  if(item.is_rest)continue
  for(const raw of [gearFor(item),...(item.complex_steps||[]).map(gearFor)]){
   for(const group of String(raw||'').split(/[,;+]/)){
    // Known compound equipment means both. Slash elsewhere is an unresolved alternative.
    const s=group.trim()
    const both=/^(?:stong|stang|vektstong|vektstang)\s*(?:\/|og)\s*(?:benk|rack)$/i.test(s)||/^medisinball\s*\/\s*veggmål$/i.test(s)||/^(?:vektstong|stong)\s*\/\s*strikk$/i.test(s)
    const pieces=s.split(/\s*(?:\/|\bog\b)\s*/i).map(token).filter(Boolean)
    if(!expandAlternatives&&!both&&s.includes('/')&&pieces.length>1){
     const keys=unique(pieces.map(x=>x.key))
     if(keys.length>1)add({key:'alt:'+keys.slice().sort().join('|'),label:pieces.map(x=>x.label).join(' / '),alternatives:keys})
     else add(pieces[0])
    }else pieces.forEach(add)
   }
  }
 }
 const values=[...result.values()]
 // Bodyweight is only a gear indicator when no physical equipment is listed.
 return !includeBodyweight&&values.length>1?values.filter(x=>x.key!=='body'):values
}
export function libraryEquipmentLabels(items){
 return compactGear(items,{expandAlternatives:true,includeBodyweight:true}).map(item=>item.label)
}
export function compactWodInfo(wod){
 const parts=cardParts(wod),all=parts.flatMap(p=>p.items||[]).filter(i=>!i.is_rest)
 const performing=parts.filter(p=>!p.warm&&(!p.purpose||p.purpose==='perform'))
 const relevant=performing.length?performing:parts
 const items=relevant.flatMap(p=>p.items||[]).filter(i=>!i.is_rest)
 const names=unique(items.map(i=>String(i.exercise_name||i.name||'').trim()).filter(Boolean))
 const profile=muscleProfile(items)
 const formatNames=relevant.map(p=>{const f=p.formatLabel||p.format||'Økt';return f==='Strength'?'Styrke':f==='E1MOM'?'EMOM':f})
 const formats=unique(formatNames).map(f=>{const count=formatNames.filter(x=>x===f).length;return count>1?count+' × '+f:f}).join(' · ')
 const minutes=Number(wod.duration_minutes)
 return {formats:formats||wod.format||'Økt',minutes:Number.isFinite(minutes)&&minutes>0?minutes:null,names,primary:regions(profile.primary),secondary:regions(profile.secondary),unknown:profile.unknown,mobility:profile.mobility>0&&profile.mobility===profile.known,gear:compactGear(all)}
}

// A card's action label names the WOD. Keep the optional synopsis separate.
export function compactWodDescription(info,{daily=false,privateWod=false,benchmark=false,planned=false}={}){
 const statuses=[daily?'Dagens WOD':null,privateWod?'Upublisert':null,planned?'Treningsplan':null,benchmark?'Benchmark':null]
 const zones=info.primary?.slice(0,3)
 const gear=info.gear?.slice(0,4).map(x=>x.label)
 return [...statuses,info.formats,info.minutes!=null?info.minutes+' minutt':null,
  zones?.length?'Muskelområde: '+zones.join(', '):info.mobility?'Mobilitet':null,
  gear?.length?'Utstyr: '+gear.join(', ')+(info.gear.length>gear.length?', og '+(info.gear.length-gear.length)+' til':''):null
 ].filter(Boolean).join('. ') + '.'
}
