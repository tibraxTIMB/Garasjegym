export function partnerReceiptInput(draft={}){
 if(!['completed','incomplete'].includes(draft.status))return {issue:'Vel ditt faktiske resultat.'}
 const number=(s,max)=>s==null||String(s).trim()===''?null:/^\d+$/.test(String(s))&&Number.isSafeInteger(Number(s))&&Number(s)<=max?Number(s):NaN
 const rounds=number(draft.rounds,999),row=number(draft.row,1000000),bike=number(draft.bike,1000000)
 if([rounds,row,bike].some(Number.isNaN))return {issue:'Bruk gyldige, ikkje-negative heiltal.'}
 const note=String(draft.note||'').trim()
 if(note.length>2000)return {issue:'Notatet er for langt.'}
 return {value:{status:draft.status,rounds,row,bike,note}}
}
export function partnerTimeLabel(seconds){const s=Math.max(0,Math.floor(Number(seconds)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
