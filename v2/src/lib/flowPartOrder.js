// FLOWWERK: preserve stable block IDs, contiguous legacy warmup groups and row order.
function groups(parts){
 const result=[]
 for(const part of parts){
  const group=part.warmup_group&&result.find(g=>g[0].warmup_group===part.warmup_group)
  if(group)group.push(part);else result.push([part])
 }
 return result
}
export function insertFlowPart(parts,part,anchorId,where='after'){
 if(!anchorId)return [...parts,part]
 const g=groups(parts),i=g.findIndex(x=>x.some(b=>b.id===anchorId))
 if(i<0)return [...parts,part]
 g.splice(i+(where==='before'?0:1),0,[part])
 return g.flat()
}
export function moveFlowPart(parts,id,delta){
 const g=groups(parts),i=g.findIndex(x=>x.some(b=>b.id===id)),j=i+delta
 if(!Number.isInteger(delta)||i<0||j<0||j>=g.length||i===j)return parts
 const [m]=g.splice(i,1);g.splice(j,0,m);return g.flat()
}
export function orderFlowRows(parts,rows){
 const index=new Map(parts.map((b,i)=>[b.id,i]))
 return [...rows].sort((a,b)=>(index.get(a.blockId??a.block_id)??Infinity)-(index.get(b.blockId??b.block_id)??Infinity))
}
