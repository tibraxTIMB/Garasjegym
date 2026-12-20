import {boxHeightExercise,boxHeightDefaults} from '../lib/doseProfile.js'
import React,{useEffect,useRef,useState} from 'react'
import {CheckCircle2,LoaderCircle,Plus,ShieldCheck,Users,Trophy,Dumbbell,Coffee,Medal,Search,CalendarDays,ChevronDown,ChevronUp,Filter} from 'lucide-react'
import {rankForCount,RANK_TITLES} from './Overview.jsx'
import {supabase} from '../lib/supabase.js'
import CoffeeBar from './CoffeeBar.jsx'
import { RELEASE_NAME } from '../lib/release.js'
import { canManageMemberAccess } from '../lib/membershipAccess.js'
import WodImportPanel from './WodImportPanel.jsx'
import GarageMaintenance from './GarageMaintenance.jsx'
import GarageInventory from './GarageInventory.jsx'
import PlatformStudio from './PlatformStudio.jsx'
import Safehouse from './Safehouse.jsx'
import './admin-advanced.css'
import GarageOwnerBadge from './GarageOwnerBadge.jsx'
import {DnaChoice} from './DesignDNA.jsx'
import {useFlowConfirm,FlowConfirmDialog} from './FlowEntry.jsx'
import ExerciseMark from './ExerciseMark.jsx'

export default function Admin({profile,onOpenWodImport,onOpenPTAdmin=()=>{},onOpenPTClients=()=>{},onOpenWodLibrary=()=>{},initialTab='oversikt',focusToken=0,initialMemberSearch='',officeMode=false}){
 const [members,setMembers]=useState([]),[wods,setWods]=useState([]),[exercises,setExercises]=useState([]),[rankCounts,setRankCounts]=useState({}),[adminTab,setAdminTab]=useState(initialTab)
 useEffect(()=>setAdminTab(initialTab),[initialTab,focusToken])
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [wodName,setWodName]=useState(''),[wodFormat,setWodFormat]=useState('AMRAP'),[wodMinutes,setWodMinutes]=useState('20'),[wodMoves,setWodMoves]=useState(''),[wodNotes,setWodNotes]=useState(''),[wodWork,setWodWork]=useState('60'),[wodRest,setWodRest]=useState('0'),[wodRounds,setWodRounds]=useState('5'),[editingWod,setEditingWod]=useState(null)
 const [exerciseName,setExerciseName]=useState(''),[category,setCategory]=useState('Styrke'),[equipment,setEquipment]=useState(''),[videoUrl,setVideoUrl]=useState(''),[bodyArea,setBodyArea]=useState('Fullkropp'),[exerciseDescription,setExerciseDescription]=useState(''),[variantLabel,setVariantLabel]=useState(''),[doseDefaults,setDoseDefaults]=useState({rx:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},scaled:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},foundation:{men_kg:'',women_kg:'',men_cm:'',women_cm:''}}),[editingExercise,setEditingExercise]=useState(null),[showExerciseForm,setShowExerciseForm]=useState(false),[exerciseSearch,setExerciseSearch]=useState(''),[exerciseFilter,setExerciseFilter]=useState('all')
 const [wodExerciseSearch,setWodExerciseSearch]=useState(''),[wodSelectedExercises,setWodSelectedExercises]=useState([]),[customWodExercise,setCustomWodExercise]=useState('')
 const [memberSearch,setMemberSearch]=useState(initialMemberSearch),[memberFilter,setMemberFilter]=useState('all'),[editingMemberId,setEditingMemberId]=useState(''),[memberNameDraft,setMemberNameDraft]=useState(''),[rankSearch,setRankSearch]=useState(''),[rankCatalogueOpen,setRankCatalogueOpen]=useState(false)
 const [inviteEmail,setInviteEmail]=useState('')
 const actionLock=useRef(false),confirmation=useFlowConfirm()
 function beginAction(key){if(actionLock.current)return false;actionLock.current=true;setBusy(key);setError('');setNotice('');return true}
 function endAction(){actionLock.current=false;setBusy('')}
 const filteredMembers=members.filter(m=>{const q=memberSearch.trim().toLowerCase();const matches=!q||(m.display_name||'').toLowerCase().includes(q)||(m.email||'').toLowerCase().includes(q)||m.role.toLowerCase().includes(q);return matches&&(memberFilter==='all'||(memberFilter==='active'?m.active:memberFilter==='pending'?m.membership_status==='pending':memberFilter==='rejected'?m.membership_status==='rejected':!m.active))})
 const isAdmin=profile.role==='admin'
 const [builderIds,setBuilderIds]=useState(null)
 const [accessBusy,setAccessBusy]=useState(false)
 const [accessError,setAccessError]=useState('')
 useEffect(()=>{
  if(!isAdmin)return
  let live=true
  supabase.from('member_builder_access').select('member_id').then(({data,error})=>{
   if(!live)return
   if(error)setAccessError('Kunne ikkje hente WOD-tilgang.')
   else setBuilderIds(data.map(row=>row.member_id))
  })
  return()=>{live=false}
 },[isAdmin,profile.id])
 async function toggleBuilder(id,enabled){
  if(accessBusy||!isAdmin)return
  setAccessBusy(true);setAccessError('')
  try{
   const table=supabase.from('member_builder_access')
   const {data,error}=await (enabled?table.delete().eq('member_id',id):table.insert({member_id:id})).select('member_id').single()
   if(error||data?.member_id!==id)throw Error()
   setBuilderIds(ids=>enabled?ids.filter(x=>x!==id):[...ids,id])
  }catch{setAccessError('Kunne ikkje endre WOD-tilgang. Last inn på nytt og prøv igjen.')}
  finally{setAccessBusy(false)}
 }
 // One identical admin-only control for both the desktop table and mobile card.
 function builderAccessControl(m){
  if(!isAdmin||m.role!=='member'||!(builderIds?.includes(m.id)||m.active&&m.membership_status==='approved'))return null
  if(!builderIds)return <button type="button" className="secondary-button" disabled>WOD-byggjar · {accessError?'Ikkje tilgjengeleg':'Hentar …'}</button>
  const enabled=builderIds.includes(m.id)
  return <button type="button" role="switch" aria-checked={enabled} aria-label={'WOD-byggjar for '+m.display_name} className={enabled?'primary-button':'secondary-button'} disabled={accessBusy||busy===m.id} onClick={()=>toggleBuilder(m.id,enabled)}>WOD-byggjar · {enabled?'På':'Av'}</button>
 }
 const filteredExercises=exercises.filter(ex=>{const q=exerciseSearch.trim().toLowerCase();const match=!q||[ex.name,ex.category,ex.body_area,ex.equipment,ex.description].some(v=>(v||'').toLowerCase().includes(q));return match&&(exerciseFilter==='all'||(exerciseFilter==='active'?ex.is_active:!ex.is_active))})
 async function load(silent=false){
  if(!silent)setLoading(true);setError('')
  const [m,e,logs]=await Promise.all([
   supabase.from('profiles').select('id,display_name,email,role,active,membership_status,created_at').order('created_at',{ascending:false}),
   supabase.from('exercises').select('id,name,category,equipment,video_url,body_area,description,is_active,prescription_profiles').order('name'),
   supabase.from('workout_logs').select('member_id')
  ])
  let w=await supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,timer_settings,is_published').order('created_at',{ascending:false})
  // Timer settings are optional until migration 006 is installed.
  if(w.error && /timer_settings|column .* does not exist/i.test(w.error.message||'')){
   w=await supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,is_published').order('created_at',{ascending:false})
  }
  if(m.error)setError(m.error.message);else setMembers(m.data||[])
  if(w.error)setError(w.error.message);else setWods(w.data||[])
  if(e.error)setError(e.error.message);else setExercises(e.data||[])
  if(logs.error)setError(logs.error.message);else setRankCounts((logs.data||[]).reduce((acc,row)=>{acc[row.member_id]=(acc[row.member_id]||0)+1;return acc},{}))
  setLoading(false)
 }
 useEffect(()=>{load();const refresh=setInterval(()=>load(true),60000);return()=>clearInterval(refresh)},[])
 async function addWod(event){
  event.preventDefault();if(editingWod?.timer_settings?.workout_schema?.platform_studio){setError('Bruk Plattformstudio.');return}if(!beginAction('wod'))return
  try{
   const {data:{user}}=await supabase.auth.getUser()
   const movements=(wodSelectedExercises.length?wodSelectedExercises.join('\n'):wodMoves).trim()
   const values={name:wodName.trim(),format:wodFormat,duration_minutes:Number(wodMinutes)||null,movements,notes:wodNotes.trim(),timer_settings:{work_seconds:Number(wodWork),rest_seconds:Number(wodRest),rounds:Number(wodRounds)}}
   let result=editingWod?await supabase.from('wods').update(values).eq('id',editingWod.id):await supabase.from('wods').insert({...values,is_published:true,created_by:user.id})
   if(result.error && /timer_settings|column .* does not exist/i.test(result.error.message||'')){
    const {timer_settings,...baseValues}=values
    result=editingWod?await supabase.from('wods').update(baseValues).eq('id',editingWod.id):await supabase.from('wods').insert({...baseValues,is_published:true,created_by:user.id})
   }
   if(result.error)throw result.error
   setWodName('');setWodMoves('');setWodSelectedExercises([]);setWodNotes('');setWodExerciseSearch('');setCustomWodExercise('');setEditingWod(null);setNotice(editingWod?'WOD oppdatert.':'WOD publisert.');await load()
  }
  catch(e){setError(e.message||'Kunne ikkje publisera WOD.')}finally{endAction()}
 }
 async function addExercise(event){
  event.preventDefault();if(!beginAction('exercise'))return
  try{
   const {data:{user}}=await supabase.auth.getUser()
   if(!exerciseName.trim())throw Error('Skriv inn eit namn på øvinga.')
   if(Object.values(doseDefaults).some(v=>[v.men_kg,v.women_kg].some(x=>x!==''&&(!Number.isFinite(Number(x))||Number(x)<0))))throw Error('Belastning må vera eit gyldig tal på minst 0 kg.')
   if(Object.values(doseDefaults).some(v=>[v.men_cm,v.women_cm].some(x=>x!=null&&x!==''&&(!Number.isFinite(Number(x))||Number(x)<=0||Number(x)>300))))throw Error('Bokshøgd må vera større enn 0 og høgst 300 cm.');
   const values={name:exerciseName.trim(),category,equipment,video_url:videoUrl.trim()||null,body_area:bodyArea,description:exerciseDescription.trim(),prescription_profiles:{version:1,variant_label:variantLabel.trim()||equipment.trim()||'Standardvariant',levels:Object.fromEntries(Object.entries(doseDefaults).map(([level,v])=>[level,{...editingExercise?.prescription_profiles?.levels?.[level],men_kg:v.men_kg===''?null:Number(v.men_kg),women_kg:v.women_kg===''?null:Number(v.women_kg),men_cm:v.men_cm===''||v.men_cm==null?null:Number(v.men_cm),women_cm:v.women_cm===''||v.women_cm==null?null:Number(v.women_cm)}]))}}
   const result=editingExercise?await supabase.from('exercises').update(values).eq('id',editingExercise.id):await supabase.from('exercises').insert({...values,created_by:user.id})
   if(result.error)throw result.error
   setExerciseName('');setEquipment('');setVideoUrl('');setBodyArea('Fullkropp');setExerciseDescription('');setVariantLabel('');setDoseDefaults({rx:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},scaled:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},foundation:{men_kg:'',women_kg:'',men_cm:'',women_cm:''}});setEditingExercise(null);setShowExerciseForm(false);setNotice(editingExercise?'Øving oppdatert.':'Øving lagra i biblioteket.');await load()
  }catch(e){setError(e.message||'Kunne ikkje lagra øving.')}finally{endAction()}
 }
 function canManageMember(member){return canManageMemberAccess(profile,member)}
 function startMemberRename(member){setEditingMemberId(member.id);setMemberNameDraft(member.display_name||'')}
 function cancelMemberRename(){setEditingMemberId('');setMemberNameDraft('')}
 async function saveMemberName(member){
  const display_name=memberNameDraft.trim()
  if(!display_name){setError('Medlemmet må ha eit visingsnamn.');return}
  if(display_name.length>60){setError('Visingsnamnet kan ikkje vera lengre enn 60 teikn.');return}
  if(await updateMember(member,{display_name}))setEditingMemberId('')
 }
 async function deleteMember(member){
  if(!isAdmin||member.id===profile.id){setError('Du kan ikkje sletta din eigen konto.');return}
  const label=member.display_name||member.email||'denne brukaren'
  if(!beginAction(member.id))return
  try{
   if(!await confirmation.ask({title:'Sletta brukar permanent?',message:label+' ('+(member.email||'utan e-post')+'). Innlogginga blir fjerna permanent. Tilknytt historikk kan bli påverka.',confirmLabel:'Slett brukar',danger:true}))return
   const {data,error:invokeError}=await supabase.functions.invoke('admin-delete-user',{body:{user_id:member.id}})
   if(invokeError){
    let message=invokeError.message||'Kunne ikkje sletta brukaren.'
    try{
     const payload=await invokeError.context?.json?.()
     if(payload?.error)message=payload.error
     if(payload?.linked_history?.length){
      message+=' Knytte data: '+payload.linked_history.map(row=>row.area+(row.count>1?' ('+row.count+')':'')).join(', ')+'.'
     }
    }catch{/* Vis standardfeilen dersom Edge Function-svaret ikkje kan lesast. */}
    throw new Error(message)
   }
   if(data?.error)throw new Error(data.error)
   setNotice('Brukaren er sletta.')
   await load()
  }catch(e){setError(e.message||'Kunne ikkje sletta brukaren.')}
  finally{endAction()}
 }
 async function inviteMember(event){
  event.preventDefault()
  if(!isAdmin)return
  const email=inviteEmail.trim().toLowerCase()
  if(!email)return
  if(!beginAction('invite-member'))return
  try{
   const {data,error:invokeError}=await supabase.functions.invoke('admin-invite-user',{body:{email}})
   if(invokeError){
    let message=invokeError.message||'Kunne ikkje senda invitasjon.'
    try{const payload=await invokeError.context?.json?.();if(payload?.error)message=payload.error}catch{/* Standardfeil er nok. */}
    throw new Error(message)
   }
   if(data?.error&&!data?.invited)throw new Error(data.error)
   setNotice(data?.approved?'Standardinvitasjon sendt til '+email+'. Medlemskontoen er oppretta. Den nye brukaren opnar lenkja, får GarasjeGym-velkomst og vel sitt eige passord.':data?.error||'Invitasjonen er send. Kontroller medlemmet i registeret.')
   setInviteEmail('')
   await load(true)
  }catch(e){setError(e.message||'Kunne ikkje oppretta medlemskontoen.')}
  finally{endAction()}
 }
 async function updateMember(member,patch){
  if(!canManageMember(member)){setError('Du har ikkje tilgang til å endra denne medlemsprofilen.');return}
  if(Object.prototype.hasOwnProperty.call(patch,'role')&&(!isAdmin||member.id===profile.id)){setError('Berre admin kan endra roller, og du kan ikkje endra di eiga rolle.');return}
  if(Object.prototype.hasOwnProperty.call(patch,'active')&&(member.id===profile.id||(!isAdmin&&member.role!=='member'))){setError('Du kan ikkje deaktivere denne kontoen.');return}
  if(!beginAction(member.id))return false
  try{
   const label=member.display_name||member.email||'Medlem'
   if(Object.prototype.hasOwnProperty.call(patch,'role')&&patch.role!==member.role&&!await confirmation.ask({title:'Endra rolle?',message:label+' · '+member.role+' → '+patch.role+'. Dette endrar tilgangane i appen.',confirmLabel:'Endra rolle',danger:patch.role==='admin'}))return false
   if((patch.active===false||patch.membership_status==='rejected')&&!await confirmation.ask({title:patch.membership_status==='rejected'?'Avslå søknad?':'Deaktiver medlem?',message:label+' mistar tilgang til appen.',confirmLabel:patch.membership_status==='rejected'?'Avslå':'Deaktiver',danger:true}))return false
   const {error:e}=await supabase.from('profiles').update(patch).eq('id',member.id);if(e)throw e;setNotice('Medlemsprofil oppdatert.');await load();return true
  }catch(e){setError(e.message||'Kunne ikkje oppdatera medlemmet.');return false}finally{endAction()}
 }
 function editWod(wod){if(wod.timer_settings?.workout_schema?.platform_studio){setAdminTab('plattformstudio');return}setEditingWod(wod);setWodName(wod.name||'');setWodFormat(wod.format||'AMRAP');setWodMinutes(String(wod.duration_minutes||20));setWodMoves(wod.movements||'');setWodSelectedExercises((wod.movements||'').split(/\n|,/).map(x=>x.trim()).filter(Boolean));setWodNotes(wod.notes||'');setWodWork(String(wod.timer_settings?.work_seconds??60));setWodRest(String(wod.timer_settings?.rest_seconds??0));setWodRounds(String(wod.timer_settings?.rounds??5));window.scrollTo({top:0,behavior:'smooth'})}
 function addWodExercise(name){const value=String(name||'').trim();if(!value)return;setWodSelectedExercises(current=>[...current,value]);setWodMoves(current=>[current,value].filter(Boolean).join('\n'));setWodExerciseSearch('');setCustomWodExercise('')}
 function removeWodExercise(index){setWodSelectedExercises(current=>current.filter((_,i)=>i!==index));setWodMoves(current=>current.split(/\n|,/).map(x=>x.trim()).filter((_,i)=>i!==index).join('\n'))}
 function moveWodExercise(index,direction){const next=[...wodSelectedExercises];const target=index+direction;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target],next[index]];setWodSelectedExercises(next);setWodMoves(next.join('\n'))}
 async function cancelWodEdit(){if(actionLock.current)return;if(await confirmation.ask({title:'Forkasta WOD-endringar?',message:'Ulagra endringar blir fjerna.',confirmLabel:'Forkast',danger:true})){setEditingWod(null);setWodName('');setWodMoves('');setWodSelectedExercises([]);setWodNotes('')}}
 async function toggleWod(wod){
  if(!beginAction(wod.id))return;try{const {error:e}=await supabase.from('wods').update({is_published:!wod.is_published}).eq('id',wod.id);if(e)throw e;await load()}catch(e){setError(e.message)}finally{endAction()}
 }
 function editExercise(ex){
  setEditingExercise(ex);setExerciseName(ex.name||'');setCategory(ex.category||'Styrke');setEquipment(ex.equipment||'');setVideoUrl(ex.video_url||'');setBodyArea(ex.body_area||'Fullkropp');setExerciseDescription(ex.description||'');setVariantLabel(ex.prescription_profiles?.variant_label||ex.equipment||'');setDoseDefaults(Object.fromEntries(['rx','scaled','foundation'].map(level=>[level,{men_kg:ex.prescription_profiles?.levels?.[level]?.men_kg??'',women_kg:ex.prescription_profiles?.levels?.[level]?.women_kg??'',men_cm:ex.prescription_profiles?.levels?.[level]?.men_cm??'',women_cm:ex.prescription_profiles?.levels?.[level]?.women_cm??''}])));setShowExerciseForm(true)
  window.scrollTo({top:0,behavior:'smooth'})
 }
 function cancelExerciseEdit(){
  setEditingExercise(null);setExerciseName('');setEquipment('');setVideoUrl('');setBodyArea('Fullkropp');setExerciseDescription('');setVariantLabel('');setDoseDefaults({rx:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},scaled:{men_kg:'',women_kg:'',men_cm:'',women_cm:''},foundation:{men_kg:'',women_kg:'',men_cm:'',women_cm:''}});setShowExerciseForm(false)
 }
 async function toggleExercise(ex){
  if(!beginAction(ex.id))return;try{const {error:e}=await supabase.from('exercises').update({is_active:!ex.is_active}).eq('id',ex.id);if(e)throw e;await load()}catch(e){setError(e.message)}finally{endAction()}
 }
 if(loading)return <div className="training-state"><LoaderCircle className="spin" size={20}/> Hentar administrasjon …</div>
 return <div className={"admin-module"+(officeMode?" wk-admin-office":"")}>
  {!officeMode&&<div className="training-heading"><div><div className="section-kicker">{RELEASE_NAME} · KONTROLLPANEL</div><h3>Administrasjon</h3></div><div className="garage-author-line"><GarageOwnerBadge userId={profile.id}/><span className="count-pill">{profile.role.toUpperCase()}</span></div></div>}
  {error&&<div className="auth-error" role="alert">{error}</div>}{notice&&<div className="auth-message" role="status"><CheckCircle2 size={15}/>{notice}</div>}
  {!officeMode&&<div className="admin-stats admin-stats-compact" aria-label="Snarvegar til driftstal">
    <button type="button" title="Opna medlemsregister" onClick={()=>{setMemberSearch('');setMemberFilter('all');setAdminTab('medlemmer')}}><Users size={16} aria-hidden="true"/><strong>{members.length}</strong><span>Medlemmar</span></button>
    <button type="button" title="Vis aktive medlemmar" onClick={()=>{setMemberSearch('');setMemberFilter('active');setAdminTab('medlemmer')}}><ShieldCheck size={16} aria-hidden="true"/><strong>{members.filter(m=>m.active).length}</strong><span>Aktive</span></button>
    <button type="button" title="Opna WOD-bibliotek" onClick={onOpenWodLibrary}><Dumbbell size={16} aria-hidden="true"/><strong>{wods.length}</strong><span>WOD-ar</span></button>
    <button type="button" title="Opna øvingsbibliotek" onClick={()=>setAdminTab('ovingar')}><Plus size={16} aria-hidden="true"/><strong>{exercises.length}</strong><span>Øvingar</span></button>
   </div>}
  <nav className="admin-tabs" aria-label="Administrasjonsområde">
   {(officeMode?[['medlemmer','Medlemmer og tilgang',Users],['rang','Rang og framgang',Trophy]]:[['oversikt','Oversikt',ShieldCheck],['medlemmer','Medlemmer og tilgang',Users],['rang','Rang & achievements',Trophy],['kaffi','Kaffebar',Coffee],['ovingar','Øvingsbibliotek',Dumbbell],...(isAdmin?[['drift','Drift',ShieldCheck]]:[])]).map(([id,label,Icon])=><button type="button" key={id} className={adminTab===id?'selected':''} aria-current={adminTab===id?'page':undefined} onClick={()=>setAdminTab(id)}><Icon size={15}/>{label}</button>)}
  </nav>
  {adminTab==='oversikt'&&<div className="admin-dashboard-grid">
   <article className="admin-dashboard-card"><span className="section-kicker">MEDLEMSSTATUS</span><strong>{members.filter(m=>m.active).length} / {members.length}</strong><p>Aktive medlemmar</p><button className="secondary-button" onClick={()=>setAdminTab('medlemmer')}>Opne medlemsregister</button></article>
   <article className="admin-dashboard-card"><span className="section-kicker">TRENING</span><strong>{Object.values(rankCounts).reduce((a,b)=>a+b,0)}</strong><p>Registrerte treningsøkter</p><button className="secondary-button" onClick={()=>setAdminTab('rang')}>Sjå rang og framgang</button></article>
   <article className="admin-dashboard-card"><span className="section-kicker">INNHALD</span><strong>{wods.length} WOD-ar · {exercises.length} øvingar</strong><p>Bibliotek og øvingsbank</p><button className="secondary-button" onClick={()=>setAdminTab('ovingar')}>Administrer øvingar</button></article>
   <article className="admin-dashboard-card"><span className="section-kicker">DRIFT</span><strong>Kaffi · booking · PT</strong><p>Daglege arbeidsflater ligg i eigne menyar</p><button className="secondary-button" onClick={()=>setAdminTab(isAdmin?'drift':'kaffi')}>{isAdmin?'Opne drift':'Opne kaffebar'}</button></article>
  </div>}
  {isAdmin&&adminTab==='plattformstudio'&&<PlatformStudio profile={profile} exercises={exercises} wods={wods} onBack={()=>setAdminTab('drift')} onSaved={()=>load(true)} onLibrary={onOpenWodLibrary}/>}
  {isAdmin&&adminTab==='utstyr'&&<><button type="button" className="secondary-button" onClick={()=>setAdminTab('drift')}>← Tilbake til Drift</button><GarageInventory profile={profile}/></>}
  {isAdmin&&adminTab==='drift'&&<section className="engine-section admin-drift-hub"><div className="training-heading"><div><span className="section-kicker">DAGLEG DRIFT</span><h4>Drift</h4></div></div>
    <div className="admin-drift-actions">
      <button type="button" onClick={()=>setAdminTab('plattformstudio')}><span>Plattformstudio · beta</span><small>Bygg gruppetimar visuelt · stasjonar, format, dosering og rotasjon</small><b>Opna studio →</b></button>
      <button type="button" onClick={()=>setAdminTab('utstyr')}><span>Utstyrsinventar</span><small>Utstyr, mengd, vekt og merknader</small><b>Opna inventar →</b></button>
      <button type="button" onClick={onOpenPTClients}><span>PT-kundar – dagleg oppfølging</span><small>Vel kunde, sjå tildelte WOD-ar, før PT-notat og planlegg vidare</small><b>Opna PT-kundar →</b></button>
      <button type="button" onClick={onOpenPTAdmin}><span>PT-register og førespurnader</span><small>Administrer nye førespurnader, trenarar og tildelingar</small><b>Opna PT-administrasjon →</b></button>
      <button type="button" onClick={()=>setAdminTab('medlemmer')}><span>Medlemmer og tilgang</span><small>Godkjen søknader og administrer brukarar</small><b>Opna medlemsregister →</b></button>
      <button type="button" onClick={()=>setAdminTab('kaffi')}><span>Kaffi og bestillingar</span><small>Handter bestillingar og kaffibaren</small><b>Opna kaffibaren →</b></button>
    </div>
    <details className="admin-advanced-tools admin-drift-details"><summary><strong>Sikkerheitskopi</strong><span>Backup på eigen PC · kontroll og gjenoppretting</span></summary><div className="admin-advanced-content"><Safehouse profile={profile}/></div></details>
    <details className="admin-advanced-tools admin-drift-details"><summary><strong>Reinhald og vedlikehald</strong><span>Kvitteringar, plan og påminningar</span></summary><div className="admin-advanced-content"><GarageMaintenance profile={profile}/></div></details>
    <details className="admin-advanced-tools admin-drift-details"><summary><strong>WOD-import</strong><span>Administrer innhald</span></summary><div className="admin-advanced-content"><WodImportPanel exerciseCatalog={exercises.filter(ex=>ex.is_active)} onApply={onOpenWodImport}/></div></details>
  </section>}
  {isAdmin&&adminTab==='medlemmer'&&<form className="admin-member-invite engine-section" onSubmit={inviteMember}><div className="section-kicker">TRYGG MEDLEMSINVITASJON</div><h4>Inviter ein ny brukar</h4><p>Berre administrator kan invitera. Den inviterte får ei personleg lenkje, vel sitt eige passord og får vanleg medlemstilgang – aldri adminrettar.</p><div className="admin-invite-preview"><div className="admin-invite-preview-head"><Dumbbell size={18}/> GARASJEGYM · VELKOMST ETTER E-POSTEN</div><p>Me brukar standard invitasjons-e-post frå Supabase. Når medlemmet opnar lenkja, kjem denne GarasjeGym-velkomsten fram:</p><ul><li>🏋️ WOD og økter</li><li>🏆 Personlege rekordar</li><li>📅 PT og timar</li><li>☕ Fellesskap</li></ul><small>Medlemmet opprettar der sitt eige passord på minst 12 teikn. Du treng ikkje endra e-postmalen.</small></div><div className="admin-member-invite-row"><label>E-postadresse<input type="email" autoComplete="email" required value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="namn@epost.no"/></label><button type="submit" className="primary-button" disabled={busy==='invite-member'}><Plus size={16}/>{busy==='invite-member'?'Sender …':'Opprett og inviter'}</button></div></form>}
  {adminTab==='medlemmer'&&<section className="engine-section">{accessError&&<p role="alert">{accessError}</p>}<div className="training-heading"><div><span className="section-kicker">MEDLEMSADMINISTRASJON</span><h4>Medlemsregister · {filteredMembers.length} av {members.length}</h4></div><span className="count-pill">{members.filter(m=>m.active).length} aktive</span></div><div className="engine-fields"><label>Søk etter medlem<input value={memberSearch} onChange={e=>setMemberSearch(e.target.value)} placeholder="Namn, e-post eller rolle"/></label><div className="gg-admin-direct-filter">{officeMode?<select aria-label="Vis medlemmar" value={memberFilter} onChange={e=>setMemberFilter(e.target.value)}>{[["all","Alle"],["active","Aktive"],["pending","Søknader"],["inactive","Inaktive"],["rejected","Avslåtte"]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>:<DnaChoice label="Vis medlemmar" value={memberFilter} onChange={setMemberFilter} options={[{value:"all",label:"Alle"},{value:"active",label:"Aktive"},{value:"pending",label:"Søknader"},{value:"inactive",label:"Inaktive"},{value:"rejected",label:"Avslåtte"}]}/> }</div></div><div className="admin-member-help">Her handterer du søknader, medlemskap, roller og tilgang. Berre admin kan godkjenna nye medlemmer og endra roller.</div>{isAdmin&&<div className="admin-approval-summary"><strong>{members.filter(m=>m.membership_status==="pending").length} ventande søknader</strong><button type="button" className="secondary-button" onClick={()=>setMemberFilter("pending")}>Vis søknader</button></div>}{filteredMembers.length?officeMode?<div className="wk-tablewrap"><table aria-label="Tilgang og medlemskap på PC"><thead><tr><th>Medlem</th><th>Rolle</th><th>Status</th><th>Økter</th><th>Handlingar</th></tr></thead><tbody>{filteredMembers.map(m=>{const count=rankCounts[m.id]||0;const rank=rankForCount(count);const canManage=canManageMember(m);const isSelf=m.id===profile.id;return <tr key={m.id}><td className="admin-member-main">{editingMemberId===m.id?<form className="admin-member-rename" onSubmit={e=>{e.preventDefault();saveMemberName(m)}}><label>Visingsnamn<input autoFocus maxLength={60} value={memberNameDraft} onChange={e=>setMemberNameDraft(e.target.value)} placeholder="Namn som skal visast i appen"/></label><div className="admin-member-actions"><button className="primary-button" disabled={busy===m.id}>Lagre namn</button><button type="button" className="secondary-button" onClick={cancelMemberRename}>Avbryt</button></div></form>:<><strong>{m.display_name||'Utan namn'}</strong><small>{m.email||'E-post ikkje registrert'} · {m.role} · {m.membership_status==='pending'?'Ventande godkjenning':m.membership_status==='rejected'?'Avslått':m.active?'Aktiv':'Deaktivert'} · {count} økter · {rank.title} (nivå {rank.level}){isSelf?' · Deg':''}</small></>}</td><td>{m.role}</td><td>{m.membership_status==='pending'?'Ventande':m.membership_status==='rejected'?'Avslått':m.active?'Aktiv':'Deaktivert'}</td><td>{count}</td><td>{isAdmin&&m.membership_status==='pending'&&<div className="admin-member-actions"><button type="button" className="primary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{membership_status:'approved',active:true})}>Godkjenn</button><button type="button" className="secondary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{membership_status:'rejected',active:false})}>Avslå</button></div>}{canManage&&<div className="admin-member-actions">{editingMemberId!==m.id&&<button type="button" className="secondary-button" disabled={busy===m.id} onClick={()=>startMemberRename(m)}>Endra namn</button>}{builderAccessControl(m)}{isAdmin&&!isSelf&&<select aria-label={'Rolle for '+(m.display_name||'medlem')} value={m.role} onChange={e=>updateMember(m,{role:e.target.value})} disabled={busy===m.id}><option value="member">Medlem</option><option value="manager">Manager</option><option value="admin">Admin</option></select>}{!isSelf&&(isAdmin||m.role==='member')&&m.membership_status!=='pending'&&m.membership_status!=='rejected'&&<button className="secondary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{active:!m.active})}>{m.active?'Deaktiver':'Aktiver'}</button>}{isAdmin&&!isSelf&&<button type="button" className="danger-button" disabled={busy===m.id} onClick={()=>deleteMember(m)}>Slett brukar</button>}</div>}</td></tr>})}</tbody></table></div>:filteredMembers.map(m=>{const count=rankCounts[m.id]||0;const rank=rankForCount(count);const canManage=canManageMember(m);const isSelf=m.id===profile.id;return <article className="admin-member admin-member-enhanced" key={m.id}><div className="admin-member-main">{editingMemberId===m.id?<form className="admin-member-rename" onSubmit={e=>{e.preventDefault();saveMemberName(m)}}><label>Visingsnamn<input autoFocus maxLength={60} value={memberNameDraft} onChange={e=>setMemberNameDraft(e.target.value)} placeholder="Namn som skal visast i appen"/></label><div className="admin-member-actions"><button className="primary-button" disabled={busy===m.id}>Lagre namn</button><button type="button" className="secondary-button" onClick={cancelMemberRename}>Avbryt</button></div></form>:<><strong>{m.display_name||'Utan namn'}</strong><small>{m.email||'E-post ikkje registrert'} · {m.role} · {m.membership_status==='pending'?'Ventande godkjenning':m.membership_status==='rejected'?'Avslått':m.active?'Aktiv':'Deaktivert'} · {count} økter · {rank.title} (nivå {rank.level}){isSelf?' · Deg':''}</small></>}</div>{isAdmin&&m.membership_status==='pending'&&<div className="admin-member-actions"><button type="button" className="primary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{membership_status:'approved',active:true})}>Godkjenn</button><button type="button" className="secondary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{membership_status:'rejected',active:false})}>Avslå</button></div>}{canManage&&<div className="admin-member-actions">{editingMemberId!==m.id&&<button type="button" className="secondary-button" disabled={busy===m.id} onClick={()=>startMemberRename(m)}>Endra namn</button>}{builderAccessControl(m)}{isAdmin&&!isSelf&&<select aria-label={'Rolle for '+(m.display_name||'medlem')} value={m.role} onChange={e=>updateMember(m,{role:e.target.value})} disabled={busy===m.id}><option value="member">Medlem</option><option value="manager">Manager</option><option value="admin">Admin</option></select>}{!isSelf&&(isAdmin||m.role==='member')&&m.membership_status!=='pending'&&m.membership_status!=='rejected'&&<button className="secondary-button" disabled={busy===m.id} onClick={()=>updateMember(m,{active:!m.active})}>{m.active?'Deaktiver':'Aktiver'}</button>}{isAdmin&&!isSelf&&<button type="button" className="danger-button" disabled={busy===m.id} onClick={()=>deleteMember(m)}>Slett brukar</button>}</div>}</article>}):<div className="empty-state">Ingen medlemmar samsvarar med søket.</div>}</section>}
  {adminTab==='rang'&&<section className="engine-section"><div className="training-heading"><div><span className="section-kicker">MEDLEMSUTVIKLING</span><h4>Rang og achievements</h4></div><span className="count-pill">{members.length} medlemmar</span></div><div className="admin-achievement-summary"><div><Trophy size={18}/><strong>{members.filter(m=>(rankCounts[m.id]||0)>=1).length}</strong><span>Har starta</span></div><div><Medal size={18}/><strong>{members.filter(m=>(rankCounts[m.id]||0)>=10).length}</strong><span>10+ økter</span></div><div><Dumbbell size={18}/><strong>{members.filter(m=>(rankCounts[m.id]||0)>=50).length}</strong><span>50+ økter</span></div><div><Trophy size={18}/><strong>{members.filter(m=>(rankCounts[m.id]||0)>=100).length}</strong><span>100+ økter</span></div></div><div className="admin-rank-list">{[...members].sort((a,b)=>(rankCounts[b.id]||0)-(rankCounts[a.id]||0)).map((m,index)=>{const count=rankCounts[m.id]||0;const rank=rankForCount(count);return <article className="admin-rank-row" key={m.id}><div><strong>#{index+1} · {m.display_name||'Utan namn'}</strong><small>{rank.title} · nivå {rank.level} · {'★'.repeat(rank.stars)}{'☆'.repeat(3-rank.stars)} · {m.role}</small></div><b>{count} økter</b></article>})}</div><p className="admin-note">Achievements her er førebels treningsmilepålar baserte på talet på registrerte økter. Dei er ikkje eigne, tildelte medaljar enno.</p><div className="admin-rank-catalogue"><button type="button" className="rank-catalogue-toggle" aria-expanded={rankCatalogueOpen} onClick={()=>setRankCatalogueOpen(v=>!v)}><span><span className="section-kicker">HEILE RANGSTIGEN</span><strong>Alle rangar</strong></span><span className="rank-catalogue-toggle-meta"><span className="count-pill">{RANK_TITLES.length} rangar</span>{rankCatalogueOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</span></button>{rankCatalogueOpen&&<><label className="rank-catalogue-search"><Search size={15}/><input value={rankSearch} onChange={e=>setRankSearch(e.target.value)} placeholder="Søk etter rang eller nivå …"/></label>{(()=>{const q=rankSearch.trim().toLowerCase();const filtered=RANK_TITLES.map((title,i)=>({title,level:i+1,from:i===0?0:i*3+1,to:i===199?'600+':(i+1)*3})).filter(r=>!q||r.title.toLowerCase().includes(q)||String(r.level).includes(q));const groups=[];for(let i=0;i<filtered.length;i+=25)groups.push(filtered.slice(i,i+25));return groups.length?groups.map((group,index)=><details className="rank-catalogue-group" key={group[0].level} open={!!q||index===0}><summary><strong>Nivå {group[0].level}–{group[group.length-1].level}</strong><span>{group.length} rangar</span></summary><div className="rank-catalogue-list">{group.map(r=><div className="rank-catalogue-row" key={r.level}><strong>{r.level}. {r.title}</strong><span>{r.level===1?'Startgrad':r.level===200?'600 økter · Gull for evig':r.from+'–'+r.to+' økter'}</span><b>{r.level===1?'☆☆☆':'★★★'}</b></div>)}</div></details>):<div className="empty-state">Ingen rangar passar søket.</div>})()}</>}</div></section>}
  {adminTab==='kaffi'&&<section className="engine-section"><CoffeeBar profile={profile} ordersOnly/></section>}
  {adminTab==='ovingar'&&<section className="engine-section admin-exercises-panel">
   <div className="training-heading"><div><h4>Øvingsbibliotek</h4><small aria-live="polite">{filteredExercises.length} av {exercises.length} øvingar · {exercises.filter(x=>x.is_active).length} aktive totalt</small></div><div className="admin-exercise-heading-actions"><button type="button" className="primary-button" onClick={()=>{setShowExerciseForm(v=>!v);if(editingExercise)cancelExerciseEdit()}}><Plus size={15}/>{showExerciseForm?'Skjul skjema':'Ny øving'}</button></div></div>
   <div className="admin-exercise-toolbar"><label className="admin-exercise-search"><Search size={16}/><input type="search" aria-label="Søk i øvingsbiblioteket" value={exerciseSearch} onChange={e=>setExerciseSearch(e.target.value)} placeholder="Øving, kategori eller utstyr …"/></label><div className="gg-admin-direct-filter"><DnaChoice label="Filtrer øvingar" value={exerciseFilter} onChange={setExerciseFilter} options={[{value:"all",label:"Alle"},{value:"active",label:"Aktive"},{value:"inactive",label:"Skjulte"}]}/></div></div>
   {showExerciseForm&&<form className="admin-create-form admin-exercise-form" onSubmit={addExercise}>
    <div className="admin-exercise-form-title"><strong>{editingExercise?'Rediger øving':'Legg til ny øving'}</strong><button type="button" className="icon-button" aria-label="Lukk skjema" onClick={cancelExerciseEdit}><ChevronUp size={17}/></button></div>
    <label>Namn på øving<input value={exerciseName} onChange={e=>setExerciseName(e.target.value)} placeholder="T.d. Goblet squat" required/></label>
    <div className="engine-fields"><label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)}>{['Styrke','Mobilitet','Kondisjon','Kjerne','Rehab / fysio'].map(x=><option key={x}>{x}</option>)}</select></label><label>Kroppsdel<select value={bodyArea} onChange={e=>setBodyArea(e.target.value)}>{["Fullkropp","Bein","Mage","Rygg","Overkropp","Hofte","Skulder","Kne"].map(x=><option key={x}>{x}</option>)}</select></label><label>Utstyr<input value={equipment} onChange={e=>setEquipment(e.target.value)} placeholder="T.d. stong, manualar"/></label></div>
    <label>Kort beskriving<textarea rows="2" value={exerciseDescription} onChange={e=>setExerciseDescription(e.target.value)} placeholder="Kort forklart: korleis utfører ein øvinga?"/></label>
    <section className="admin-dose-profile"><strong>Standard belastningsprofil</strong><p>Opprett éi øving per konkret variant, til dømes «Bench press – stong, flat» og «Bench press – manualar, incline». Verdiane blir førehandsutfylte i WOD Builder. La felt stå tomme dersom de ikkje har ein kvalitetssikra standard.</p>
     <label>Variantnamn<input value={variantLabel} onChange={e=>setVariantLabel(e.target.value)} placeholder="T.d. Stong · flat benk"/></label>
     <div className="admin-dose-profile-grid"><span>Nivå</span><span>Menn (kg)</span><span>Kvinner (kg)</span>
      {['rx','scaled','foundation'].map(level=><React.Fragment key={level}><strong>{level==='rx'?'RX':level==='scaled'?'Scaled':'Foundation'}</strong><input aria-label={level+' menn kg'} type="number" min="0" step="0.5" value={doseDefaults[level].men_kg} onChange={e=>setDoseDefaults(v=>({...v,[level]:{...v[level],men_kg:e.target.value}}))} placeholder="Ikkje sett"/><input aria-label={level+' kvinner kg'} type="number" min="0" step="0.5" value={doseDefaults[level].women_kg} onChange={e=>setDoseDefaults(v=>({...v,[level]:{...v[level],women_kg:e.target.value}}))} placeholder="Ikkje sett"/></React.Fragment>)}
     </div>
    {boxHeightExercise({name:exerciseName,equipment})&&<details className="admin-dose-profile"><summary>Standard bokshøgder (cm)</summary><small>Standardforslag blir brukte når felta er tomme. Vel høgder som passar utstyret og utøvaren.</small><div className="admin-dose-profile-grid"><span>Nivå</span><span>Menn</span><span>Kvinner</span>{['rx','scaled','foundation'].map(level=>{const d=boxHeightDefaults({name:exerciseName,equipment},level);return <React.Fragment key={level}><strong>{level.toUpperCase()}</strong>{[['men_cm',d.heightCmMen],['women_cm',d.heightCmWomen]].map(([field,h])=><input key={field} aria-label={level+' '+field+' cm'} type="number" min="1" max="300" value={doseDefaults[level][field]??''} placeholder={h} onChange={e=>setDoseDefaults(v=>({...v,[level]:{...v[level],[field]:e.target.value}}))}/>)}</React.Fragment>})}</div></details>}
    </section>
    <label>Videolenke<input type="url" value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} placeholder="https://…"/></label>
    <div className="admin-member-actions"><button className="primary-button" disabled={busy==='exercise'}><Plus size={15}/>{busy==='exercise'?'Lagrar …':editingExercise?'Lagre endring':'Lagre øving'}</button><button type="button" className="secondary-button" onClick={cancelExerciseEdit}>Avbryt</button></div>
   </form>}
   <div className="admin-exercise-list">{filteredExercises.map(ex=><article className="admin-exercise-item" key={ex.id}><div className="admin-exercise-item-main"><strong className="gg-admin-exercise-name"><ExerciseMark exercise={ex} size={32}/><span>{ex.name}</span></strong><div className="admin-exercise-tags"><span>{ex.category}</span><span>{ex.body_area||'Fullkropp'}</span>{ex.equipment&&<span>{ex.equipment}</span>}{ex.prescription_profiles?.variant_label&&<span>{ex.prescription_profiles.variant_label}</span>}<span className={ex.is_active?'is-active':'is-hidden'}>{ex.is_active?'Aktiv':'Skjult'}</span></div>{ex.description&&<p>{ex.description}</p>}{ex.video_url&&<a href={ex.video_url} target="_blank" rel="noreferrer">Sjå video <span aria-hidden="true">↗</span></a>}</div><div className="admin-exercise-item-actions"><button type="button" className="secondary-button" onClick={()=>editExercise(ex)}>Rediger</button><button type="button" className="secondary-button" onClick={()=>toggleExercise(ex)} disabled={busy===ex.id}>{ex.is_active?'Skjul':'Aktiver'}</button></div></article>)}{!loading&&!filteredExercises.length&&<div className="empty-state"><p>{exercises.length?'Ingen øvingar passar søket eller filteret.':'Ingen øvingar i biblioteket enno.'}</p>{(exerciseSearch.trim()||exerciseFilter!=='all')&&<button type="button" className="text-button" onClick={()=>{setExerciseSearch('');setExerciseFilter('all')}}>Nullstill søk og filter</button>}</div>}</div>
  </section>}

  <FlowConfirmDialog dialog={confirmation.dialog} onClose={confirmation.finish}/>
 </div>
}
