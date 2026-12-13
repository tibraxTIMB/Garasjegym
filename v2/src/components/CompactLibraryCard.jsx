import {useId} from 'react'
import {compactWodDescription,compactWodInfo} from '../lib/compactWodInfo.js'
import {Star,MoreHorizontal,CalendarDays,EyeOff,BookOpen} from 'lucide-react'
const paths={
 bar:'M1 14H35 M5 7V21 M9 4V24 M13 8V20 M23 8V20 M27 4V24 M31 7V21',
 db:'M12 14H24 M4 7H12V21H4Z M24 7H32V21H24Z M1 10V18 M35 10V18',
 kb:'M12 10V6Q18 -2 24 6V10 M10 11Q18 6 26 11L30 21Q29 28 18 28Q7 28 6 21Z',
 plate:'M18 1A13 13 0 1 0 18 27A13 13 0 1 0 18 1 M18 10A4 4 0 1 0 18 18A4 4 0 1 0 18 10 M18 4V7 M18 21V24',
 bike:'M8 13A7 7 0 1 0 8 27A7 7 0 1 0 8 13 M28 13A7 7 0 1 0 28 27A7 7 0 1 0 28 13 M8 20L15 8L21 20H8L24 6L28 20 M12 8H19 M22 3H28',
 row:'M2 23H34 M5 23V8L11 5L15 20 M18 18H25 M6 23L9 27 M29 23L32 27 M10 8L26 3',
 box:'M3 7L22 1L34 9V23L15 28L3 20Z M3 7L15 14L34 9 M15 14V28',
 ball:'M18 1A13 13 0 1 0 18 27A13 13 0 1 0 18 1 M6 10Q18 3 30 10 M18 1Q9 14 18 27',
 bench:'M2 8H34V13H2Z M8 13V26 M28 13V26 M3 26H13 M23 26H33',
 rack:'M5 27V2H31V27 M5 6H31 M2 16H34 M10 12V21 M26 12V21',
 dip:'M3 3H12V25 M24 3H33V25 M3 3V17 M24 3V17 M7 25H17 M19 25H29',
 pull:'M5 27V2H31V27 M5 6H31 M1 27H10 M26 27H35',
 rope:'M3 16C3 -4 33 -4 33 16 M1 16H5V28H1Z M31 16H35V28H31Z',
 band:'M18 1C-3 1 -3 27 18 27C39 27 39 1 18 1Z M18 5C3 5 3 23 18 23C33 23 33 5 18 5Z',
 trx:'M18 1V5L6 21 M18 5L30 21 M2 21H10V28H2Z M26 21H34V28H26Z',
 mat:'M3 19L12 4H33L24 19Z M3 19Q8 28 13 19 M24 19Q29 28 34 19',
 rings:'M8 1V12 M28 1V12 M8 12A7 7 0 1 0 8 26A7 7 0 1 0 8 12 M28 12A7 7 0 1 0 28 26A7 7 0 1 0 28 12',
 wall:'M4 2H32V27H4Z M18 5V23 M5 14H31',
 stick:'M4 26L32 2',ez:'M1 15H8L13 9L18 15L23 9L28 15H35 M4 7V23 M32 7V23',
 landmine:'M3 26H11 M7 26L29 3 M21 7L31 17 M25 3L35 13',
 body:'M18 1A4 4 0 1 0 18 9A4 4 0 1 0 18 1 M18 9V19 M5 14L18 11L31 14 M18 19L10 28 M18 19L26 28',
 other:'M5 5H31V25H5Z M5 11H31 M14 16H22'
}
export function EquipmentGlyph({item}){
 const alternative=item.alternatives?.length>1
 return <svg viewBox="0 0 36 30" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><title>{item.label}</title>{alternative?<><path d={paths[item.alternatives[0]]||paths.other} transform="translate(0 0) scale(.47)"/><path d={paths[item.alternatives[1]]||paths.other} transform="translate(18 15) scale(.47)"/><path d="M12 27L25 3" strokeWidth="1.6"/></>:<path d={paths[item.key]||paths.other}/>}</svg>
}
function GearStrip({gear}){
 const label=gear.length?gear.map(x=>x.label).join(', '):'Utstyr ikkje spesifisert'
 return <span className="gg-micro-gear" title={label} aria-label={label}>{gear.length?([1,2,3,4].map(cap=>{const count=gear.length>cap?Math.max(0,cap-1):gear.length;return <span aria-hidden="true" key={cap} className={'gg-gear-cap gg-gear-cap-'+cap}>{gear.slice(0,count).map(item=><EquipmentGlyph key={item.key} item={item}/>)}{gear.length>count&&<span className="gg-gear-extra">+{gear.length-count}</span>}</span>})):<span className="gg-gear-empty">–</span>}</span>
}
export default function CompactLibraryCard({wod,color,daily,favorite,favoriteBusy,onOpen,onFavorite,onActions,privateWod,benchmark,planned}){
 const synopsis=useId()
 const info=compactWodInfo(wod)
 const focus=info.primary.length?info.primary.join(' · '):info.mobility?'Mobilitet':info.unknown.length?'Muskelprofil manglar':'Ikkje spesifisert'
 const upper=info.primary.filter(x=>['Bryst','Skuldrer','Rygg','Armar'].includes(x))
 const lower=info.primary.filter(x=>['Hofte','Bein'].includes(x))
 const compactFocus=info.primary.length>3?[upper.length>1?'Overkropp':upper[0],info.primary.includes('Kjerne')?'Kjerne':null,lower.length>1?'Hofte/bein':lower[0]].filter(Boolean).join(' · '):focus
 const fullFocus=focus+(info.secondary.length?' | Sekundært: '+info.secondary.join(', '):'')+(info.unknown.length?' | Ufullstendig profil: '+info.unknown.join(', '):'')
 const ex=info.names.slice(0,2).join(' · ')+(info.names.length>2?' +'+(info.names.length-2):'')
 return <article className={'librarium-tile gg-micro-card tone-'+color}>
  <span id={synopsis} hidden>{compactWodDescription(info,{daily,privateWod,benchmark,planned})}</span>
  <button type="button" className="librarium-open" onClick={onOpen} aria-label={'Opna WOD-kort: '+wod.name} aria-describedby={synopsis} title={wod.name}>
   <span className="gg-micro-top"><span className="gg-micro-format" title={info.formats}>{info.formats}</span><span className="gg-micro-flags">{daily&&<CalendarDays size={12} aria-label="Dagens WOD"/>}{privateWod&&<EyeOff size={12} aria-label="Upublisert"/>}{planned&&<BookOpen size={12} aria-label="Treningsplan"/>}{benchmark&&<span title="Benchmark">PR</span>}</span><span className="gg-micro-time">{info.minutes===null?'–':info.minutes+' min'}</span></span>
   <strong className="librarium-name">{wod.name}</strong>
   <span className="gg-micro-ex" title={info.names.join(' · ')}>{ex||'Øvingar ikkje spesifiserte'}</span>
   <span className="gg-micro-focus" title={fullFocus}>{compactFocus}</span>
   <span className="gg-micro-bottom"><GearStrip gear={info.gear}/></span>
  </button>
  <div className="gg-wod-tile-actions"><button type="button" className="gg-favorite-toggle" aria-label={(favorite?'Fjern favoritt: ':'Merk som favoritt: ')+wod.name} aria-pressed={favorite} disabled={favoriteBusy} onClick={onFavorite}><Star size={21} fill={favorite?'currentColor':'none'}/></button><button type="button" className="librarium-more" aria-label={'Handlingar: '+wod.name} onClick={onActions}><MoreHorizontal size={19}/></button></div>
 </article>
}
