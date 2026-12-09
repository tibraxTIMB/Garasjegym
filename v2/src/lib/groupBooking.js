const activeStatuses=['confirmed','pending','waitlist']
const ownId=value=>typeof value==='string'&&value.trim().length>0
export const activeGroupBooking=booking=>activeStatuses.includes(booking?.status)
export const classEnrollmentOpen=(item,now=Date.now())=>ownId(item?.id)&&item.published===true&&!item.cancelled_at&&Date.parse(item.starts_at)>now

const onlyRow=data=>Array.isArray(data)&&data.length===1?data[0]:null
const unconfirmed='Sjekk statusen i timeplanen før du prøver igjen.'
const denied=action=>action==='book'?'Kunne ikkje stadfesta påmeldinga.':'Kunne ikkje stadfesta avmeldinga.'

/** One verified member mutation. An empty reply is not proof that it worked. */
export async function changeGroupBooking({client,memberId,item,booking,action,refresh}){
 const success=notice=>({notice,error:''})
 const failure=error=>({notice:'',error})
 let result
 try{
  const {data:auth,error:authError}=await client.auth.getUser()
  if(authError||!ownId(memberId)||auth?.user?.id!==memberId)return failure('Logg inn på nytt før du endrar påmeldinga.')
 }catch{return failure('Logg inn på nytt før du endrar påmeldinga.')}
 try{
  if(!classEnrollmentOpen(item)){
   result=failure(action==='book'?'Påmeldinga til denne timen er stengd.':'Avmeldinga til denne timen er stengd.')
  }else if(action==='book'){
   const {data,error}=await client.rpc('book_class',{p_class_id:item.id})
   const row=onlyRow(data)
   if(error||!ownId(row?.booking_id)||!['confirmed','waitlist'].includes(row?.booking_status))result=failure((error?.message||denied(action))+' '+unconfirmed)
   else result=success(row.booking_status==='waitlist'
    ?'Gruppetimen er full. Du står no på venteliste og får automatisk plass dersom nokon melder seg av.'
    :'Du er påmeld. Påmeldinga er lagra.')
  }else if(action==='cancel'&&ownId(booking?.id)&&booking.class_id===item.id&&booking.member_id===memberId&&activeGroupBooking(booking)){
   const {id:bookingId,status:previousStatus}=booking
   const {data,error}=await client.from('class_bookings').update({status:'cancelled'})
    .eq('id',bookingId).eq('class_id',item.id).eq('member_id',memberId).eq('status',previousStatus)
    .select('id,class_id,member_id,status')
   const row=onlyRow(data)
   if(error||row?.id!==bookingId||row.class_id!==item.id||row.member_id!==memberId||row.status!=='cancelled')result=failure((error?.message||denied(action))+' '+unconfirmed)
   else result=success(previousStatus==='waitlist'?'Du er fjerna frå ventelista.':'Påmeldinga er avbestilt.')
  }else result=failure(denied(action)+' '+unconfirmed)
 }catch{result=failure(denied(action)+' '+unconfirmed)}
 // Even an ambiguous reply may have changed the server. Reload once, never repeat the mutation.
 try{await refresh?.()}catch{/* Keep the receipt or uncertainty from the write. */}
 return result
}
