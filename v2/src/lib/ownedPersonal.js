export function ownedPersonal(query,id){
 if(!id)throw Error('Manglar eigar.')
 return query.eq('created_by',id).eq('audience','Personleg WOD')
  .eq('is_published',false).eq('is_archived',false)
}
