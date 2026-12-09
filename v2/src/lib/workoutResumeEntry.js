// The start and result views share the same protected local draft. An unconfirmed
// server receipt or an incomplete workout is NOT by itself a draft result.
export function resultReviewEntry(memberId, timerSnapshot, draft) {
 if(typeof memberId!=='string'||!memberId)return null
 const ownedDraft=draft?.memberId===memberId&&draft.mode==='active'?draft:null
 const verifiedSnapshot=timerSnapshot?.resultReviewMemberId===memberId&&typeof timerSnapshot?.resultReviewOpen==='boolean'
 if(verifiedSnapshot){
  if(timerSnapshot.resultReviewOpen!==true||timerSnapshot.sessionOpen!==true)return null
  return {title:String(timerSnapshot.title||ownedDraft?.title||'Økta di')}
 }
 if(ownedDraft?.finishOpen!==true)return null
 return {title:String(ownedDraft.title||'Økta di')}
}
