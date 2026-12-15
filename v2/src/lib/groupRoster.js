// Display-only station assignments. Never use these labels as result owners.
export function newGroupRoster(count){
 if(!Number.isInteger(count)||count<2||count>4)return [];
 return Array.from({length:count},(_,index)=>({kind:index===0?'self':'empty',name:''}));
}
export function updateGroupRoster(roster,index,kind,name=''){
 if(!Array.isArray(roster)||!Number.isInteger(index)||index<1||index>=roster.length||!['member','guest','empty'].includes(kind))return roster;
 return roster.map((slot,i)=>i===index?{kind,name:kind==='empty'?'':String(name??'').slice(0,48)}:slot);
}
export function addGroupGuest(roster){
 const index=roster.findIndex((slot,i)=>i>0&&slot.kind==='empty');
 return index<0?roster:updateGroupRoster(roster,index,'guest');
}
export function groupRosterLabel(roster,letter){
 const index=String(letter??'').charCodeAt(0)-65;
 const slot=roster?.[index];
 if(!slot)return String(letter??'');
 if(slot.kind==='self')return 'Deg';
 if(slot.kind==='empty')return 'Ledig';
 if(slot.kind==='guest')return slot.name.trim()||'Gjest '+roster.slice(0,index+1).filter(x=>x.kind==='guest').length;
 return slot.name.trim()||'Medlem '+roster.slice(0,index+1).filter(x=>x.kind==='member').length;
}
