export function partnerReceiptInput(draft={}){
 if(!['completed','incomplete'].includes(draft.status))return {issue:'Vel ditt faktiske resultat.'}
 const number=(s,max)=>s==null||String(s).trim()===''?null:/^\d+$/.test(String(s))&&Number.isSafeInteger(Number(s))&&Number(s)<=max?Number(s):NaN
 const rounds=number(draft.rounds,999)
 if(Number.isNaN(rounds))return {issue:'Bruk gyldige, ikkje-negative heiltal.'}
 const note=String(draft.note||'').trim()
 if(note.length>2000)return {issue:'Notatet er for langt.'}
 return {value:{status:draft.status,rounds,note}}
}
export function partnerTimeLabel(seconds){const s=Math.max(0,Math.floor(Number(seconds)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

export function partnerReceiptDraft(offer){
 const d=offer?.personal_draft
 return {status:['completed','incomplete'].includes(d?.status)?d.status:'',rounds:Number.isInteger(d?.rounds)?String(d.rounds):'',note:''}
}
