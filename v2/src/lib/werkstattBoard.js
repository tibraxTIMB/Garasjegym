export const BOARD_MIN_WIDTH=1100
export const BOARD_DAYS=['Måndag','Tysdag','Onsdag','Torsdag','Fredag','Laurdag','Sundag']
const integer=(v,min,max)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max
export const validSlot=(week,day)=>integer(week,1,52)&&integer(day,1,7)
export function boardOrder(rows){return [...rows].sort((a,b)=>(validSlot(a.week,a.day)?Number(a.week)*8+Number(a.day):999)-(validSlot(b.week,b.day)?Number(b.week)*8+Number(b.day):999))}
export function boardAdd(rows,week,day,wod){
 if(!validSlot(week,day))throw Error('Ugyldig plassering.')
 if(rows.length>=364||rows.filter(r=>Number(r.week)===Number(week)).length>=7)throw Error('Maks 7 økter per veke og 364 totalt.')
 if(wod&&(!wod.name||wod.is_published!==true||wod.is_archived))throw Error('Vel ein publisert WOD.')
 const row={week:Number(week),day:Number(day),title:wod?.name||'Ny økt',wod:wod?.name||'',minutes:wod?.duration_minutes||45,kind:'training'}
 return boardOrder([...rows,row])
}
export function boardMove(rows,index,week,day,{copy=false}={}){
 if(!Number.isInteger(index)||index<0||index>=rows.length||!validSlot(week,day))throw Error('Ugyldig flytting.')
 const target=Number(week),source=rows[index]
 if((copy||Number(source.week)!==target)&&rows.filter(r=>Number(r.week)===target).length>=7)throw Error('Maks 7 økter per veke.')
 if(copy&&rows.length>=364)throw Error('Maks 364 økter.')
 const row={...source,week:target,day:Number(day)}
 return boardOrder(copy?[...rows,row]:rows.map((r,i)=>i===index?row:r))
}
export function boardCopyWeek(rows,source,target){
 if(!validSlot(source,1)||!validSlot(target,1)||Number(source)===Number(target))throw Error('Vel to ulike veker.')
 const from=rows.filter(r=>Number(r.week)===Number(source))
 if(!from.length)throw Error('Veka er tom.')
 if(rows.some(r=>Number(r.week)===Number(target)))throw Error('Målveka må vera tom.')
 if(from.length>7||rows.length+from.length>364||from.some(r=>!validSlot(r.week,r.day)))throw Error('Kontroller planen før kopiering.')
 return boardOrder([...rows,...from.map(r=>({...r,week:Number(target)}))])
}
