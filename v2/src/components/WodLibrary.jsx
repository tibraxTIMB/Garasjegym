import {prescribedKgLabel} from '../lib/doseProfile.js'
import CrossFitCollection from './CrossFitCollection.jsx'
import WodWeekPlanner from './WodWeekPlanner.jsx'
import './librarium.css'
import CompactLibraryCard from './CompactLibraryCard.jsx'
import {compactWodInfo,libraryEquipmentLabels} from '../lib/compactWodInfo.js'
import {cardParts,cardDose} from '../lib/wodCard.js'
import DailyWodStrip from './DailyWodStrip.jsx'
import {useVisibleRefresh} from '../lib/visibleRefresh.js'
import {useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {BookOpen,Folder,Search,Eye,EyeOff,LoaderCircle,Clock3,Dumbbell,Play,Layers,UserPlus,Trash2,Archive,Edit3,Star,CalendarDays,Info,MoreHorizontal,ChevronDown,ChevronUp,ChevronRight,SlidersHorizontal,History,LayoutGrid,List,Keyboard,Delete,Check,X} from 'lucide-react'
import WodCard from './WodCard.jsx'
import LibraryTrainingEntry from './LibraryTrainingEntry.jsx'
import {supabase} from '../lib/supabase.js'
import {formatComplexSequence} from '../lib/wodComplexes.js'
import {getWodSideLabel} from '../lib/wodSides.js'
const formatDose=(item,level)=>{const d=item?.levels?.[level]||{};const parts=[];if(d.sets)parts.push(d.sets+' sett');if(d.reps)parts.push(d.reps+' reps');if(d.heightCm)parts.push(d.heightCm+' cm');if(d.durationSeconds)parts.push(d.durationSeconds+' sek');if(d.distanceMeters)parts.push(d.distanceMeters+' m');if(d.calories)parts.push(d.calories+' cal');if(d.loadMode==='kg'){const v=prescribedKgLabel(d,'common',item);if(v)parts.push(v)}else if(d.loadMode==='percent'&&d.percent1rm)parts.push(d.percent1rm+' % 1RM');else if(d.loadMode==='rir'&&(d.rirRange||d.rir!==''))parts.push('RIR '+(d.rirRange||d.rir));else if(d.loadMode==='bodyweight')parts.push('Kroppsvekt');if(d.tempo)parts.push('Tempo '+d.tempo);if(d.variant)parts.push('Variant: '+d.variant);if(d.instruction)parts.push(d.instruction);return parts.join(' · ')};
const localDateISO=(value=new Date())=>{const y=value.getFullYear(),m=String(value.getMonth()+1).padStart(2,'0'),d=String(value.getDate()).padStart(2,'0');return `${y}-${m}-${d}`}
const categoryOf=w=>{const stored=w?.timer_settings?.workout_schema?.library_category||w?.category;if(!stored||stored==='main')return 'standard';return stored}
const categoryLabels={warmup:'Oppvarming',flow_prep:'Felles oppvarming',flow_build:'Teknikk / arbeidsvekt',flow_recovery:'Nedtrapping',daily:'Dagens WOD',standard:'Standard-WOD',benchmark:'Benchmark-WOD',assessment:'Test og evaluering',rehab:'Rehabilitering',recovery:'Restitusjon og mobilitet',other:'Anna / spesialøkt'}
const categoryLabel=value=>categoryLabels[value]||value||'Standard-WOD'
const customCollectionPrefix='category:'
const isCustomCollection=value=>String(value).startsWith(customCollectionPrefix)
const collectionCategory=value=>String(value).slice(customCollectionPrefix.length)
const catalogCategories={fitness:'Fitness',strength:'Styrke',endurance:'Kondisjon',mobility:'Mobilitet',prep:'Oppvarming'}
const catalogCategory=w=>{const c=categoryOf(w),f=String(w.format||'').toLowerCase();if(['warmup','flow_prep','flow_build'].includes(c))return 'prep';if(['rehab','recovery','flow_recovery'].includes(c)||/mobilitet|mobility|yoga|pilates/.test(f))return 'mobility';if(/strength|styrke|superset|complex/.test(f))return 'strength';if(/row intervals|kondisjon|endurance|cardio/.test(f))return 'endurance';return 'fitness'}
const catalogItems=w=>cardParts(w).flatMap(p=>p.items||[]).filter(i=>!i.is_rest)
const equipmentOf=w=>libraryEquipmentLabels(catalogItems(w))
const rawEquipmentOf=w=>[...new Set(catalogItems(w).flatMap(i=>[i.equipment,...(i.complex_steps||[]).map(x=>x.equipment)]).flatMap(e=>String(e||'').split(/[,;+/]/)).map(e=>e.trim()).filter(Boolean))]
const family=f=>/^(?:e\d+(?:\.\d+)?mom|emom)/i.test(f||'')?'EMOM':f
const catalogFormats=w=>[...new Set([family(w.format),...cardParts(w).map(p=>family(p.format||p.formatLabel))].filter(Boolean))]
const pref=(k,d)=>{try{return localStorage.getItem('gg-librarium-'+k)||d}catch{return d}}
const putPref=(k,v)=>{try{localStorage.setItem('gg-librarium-'+k,v)}catch{}}
const naturalName=(a,b)=>String(a||'').localeCompare(String(b||''),'nn',{numeric:true,sensitivity:'base'})
const sortDefault=collection=>collection==='plans'?'sequence':collection==='recent'?'used':'newest'
const collectionSort=collection=>pref('sort-v12-'+collection,sortDefault(collection))
const compactDose=(item,level)=>{
 const d=item?.levels?.[level]
 if(!d)return ''
 const values=[]
 if(d.sets)values.push(`${d.sets} sett`)
 if(d.reps)values.push(`${d.reps} reps`)
 if(d.calories)values.push(`${d.calories} cal`)
 if(d.distanceMeters)values.push(`${d.distanceMeters} m`)
 if(d.heightCm)values.push(`${d.heightCm} cm`)
 if(d.durationSeconds)values.push(`${d.durationSeconds} sek`)
 if(d.loadMode==='kg'){
  const kg=prescribedKgLabel(d,'common',item)
  if(kg)values.push(kg)
 }else if(d.loadMode==='percent'&&d.percent1rm)values.push(`${d.percent1rm} % 1RM`)
 else if(d.loadMode==='rir'&&(d.rirRange||d.rir!==''))values.push('RIR '+(d.rirRange||d.rir))
 else if(d.loadMode==='bodyweight')values.push('kroppsvekt')
 const side=getWodSideLabel(item,level)
 if(side)values.push(side)
 return values.join(' · ')
}

export default function WodLibrary({doseVariant='common',onLaunchWod,onRegisterWod,onOpenWorkout,onEditWod,onCopyWod,staff=true,isAdmin=false,focusWodId=null,onFocusConsumed,simpleMode=false,protectedMode=false,onPrepareSynchron,directTraining=true,onPreview,contextRef,contextOwner='',headerActions=null}){
 const restored=useRef(contextRef?.current?.owner===contextOwner?contextRef.current:null).current
 const rootRef=useRef(null),firstFilter=useRef(true)
 const [wods,setWods]=useState([]),[query,setQuery]=useState(()=>restored?.query??''),[filter,setFilter]=useState(()=>restored?.filter??'all'),[quickFilter,setQuickFilter]=useState(()=>restored?.quickFilter==='category:CrossFit.com'?'all':restored?.quickFilter??'all'),[formatFilter,setFormatFilter]=useState(()=>restored?.formatFilter??'all'),[durationFilter,setDurationFilter]=useState(()=>restored?.durationFilter??'all'),[intensityFilter,setIntensityFilter]=useState(()=>restored?.intensityFilter??'all'),[currentUserId,setCurrentUserId]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [customers,setCustomers]=useState([]),[customersLoading,setCustomersLoading]=useState(true)
 const [sessionWods,setSessionWods]=useState([]),[sessionName,setSessionName]=useState(''),[sessionDate,setSessionDate]=useState(localDateISO()),[showSession,setShowSession]=useState(false),[favorites,setFavorites]=useState([]),[dailyWodId,setDailyWodId]=useState(null),[dailyDate,setDailyDate]=useState(null),[classes,setClasses]=useState([]),[classWod,setClassWod]=useState(null),[classId,setClassId]=useState(''),[expanded,setExpanded]=useState(()=>restored?.expanded??null),[categoryFilter,setCategoryFilter]=useState(()=>restored?.categoryFilter??'all')
 const [dailyUnavailable,setDailyUnavailable]=useState(false),[availabilityRetrying,setAvailabilityRetrying]=useState(false),availabilityRetryLock=useRef(false)
 const classLinkLock=useRef(false),[classLinkError,setClassLinkError]=useState('')
 const [showAdvancedFilters,setShowAdvancedFilters]=useState(false),[miniKeys,setMiniKeys]=useState(false)
 const filtersDialog=useRef(null),searchRef=useRef(null)
 const favoriteLock=useRef(false),[favoriteBusy,setFavoriteBusy]=useState(null),[favoriteError,setFavoriteError]=useState('')
 const [favoritesUnavailable,setFavoritesUnavailable]=useState(false)
 const favoriteDisabled=favoritesUnavailable||favoriteBusy!==null
 useEffect(()=>{const d=filtersDialog.current;if(showAdvancedFilters&&d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[showAdvancedFilters])
 const [scope,setScope]=useState(()=>restored?.scope??'all'),[recentLogs,setRecentLogs]=useState([]),[recentStatus,setRecentStatus]=useState('loading')
 const recentByWod=useMemo(()=>{const m=new Map();for(const row of recentLogs){if(!row.source_wod_id)continue;const value=String(row.workout_date||'')+' '+String(row.created_at||'');if(value>(m.get(row.source_wod_id)||''))m.set(row.source_wod_id,value)}return m},[recentLogs])
 const [openCardMenu,setOpenCardMenu]=useState(null)
 const [trainingEntry,setTrainingEntry]=useState(null)
 const [weekPlanner,setWeekPlanner]=useState(null)
 const [catalogCat,setCatalogCat]=useState(()=>restored?.catalogCat??'all'),[equipmentFilter,setEquipmentFilter]=useState(()=>restored?.equipmentFilter??'all'),[planFilter,setPlanFilter]=useState(()=>restored?.planFilter??'all'),[plans,setPlans]=useState([]),[planLinks,setPlanLinks]=useState([]),[planStatus,setPlanStatus]=useState('loading'),[sortBy,setSortBy]=useState(()=>restored?.sortBy??collectionSort('all')),[viewMode,setViewMode]=useState(()=>restored?.viewMode??pref('view-kompakt-v1','grid')),[visibleCount,setVisibleCount]=useState(()=>restored?.visibleCount??36)
 // Ephemeral navigation state only: never persist catalogue or customer data.
 useEffect(()=>{if(!contextRef)return;contextRef.current={owner:contextOwner,query,filter,quickFilter,formatFilter,durationFilter,intensityFilter,categoryFilter,scope,catalogCat,equipmentFilter,planFilter,sortBy,viewMode,visibleCount,expanded,scroll:contextRef.current?.owner===contextOwner?contextRef.current.scroll||0:0}},[contextRef,contextOwner,query,filter,quickFilter,formatFilter,durationFilter,intensityFilter,categoryFilter,scope,catalogCat,equipmentFilter,planFilter,sortBy,viewMode,visibleCount,expanded])
 const restoredScroll=useRef(false)
 useEffect(()=>{if(loading)return;const restore=!restoredScroll.current;restoredScroll.current=true;const main=rootRef.current?.closest('main'),scroller=main&&main.scrollHeight>main.clientHeight+4&&/auto|scroll/.test(getComputedStyle(main).overflowY)?main:document.scrollingElement;if(!scroller)return;const id=requestAnimationFrame(()=>{if(restore&&restored?.scroll>0)scroller.scrollTop=restored.scroll});const save=()=>{if(contextRef?.current?.owner===contextOwner)contextRef.current.scroll=scroller.scrollTop};const node=scroller===document.scrollingElement?window:scroller;node.addEventListener('scroll',save,{passive:true});return()=>{cancelAnimationFrame(id);node.removeEventListener('scroll',save)}},[loading,contextRef,contextOwner])
 const changeCollection=(next)=>{setQuickFilter(next);setPlanFilter('all');setScope('all');setSortBy(collectionSort(next));if(next==='warmup'||next==='benchmark'||next==='all'||next==='plans'||isCustomCollection(next)){ setFilter('all');setCategoryFilter('all');setCatalogCat('all');setFormatFilter('all');setDurationFilter('all');setIntensityFilter('all');setEquipmentFilter('all')}}; const changeSort=next=>{setSortBy(next);putPref('sort-v12-'+quickFilter,next)};useEffect(()=>{putPref('view-kompakt-v1',viewMode)},[viewMode]);
 useEffect(()=>{let active=true;if(!staff){setPlanStatus('unavailable');return}async function readPlans(){try{const [p,l]=await Promise.all([supabase.from('pt_programs').select('id,title,archived_at'),supabase.from('pt_program_sessions').select('program_id,wod_id,sequence_no,week_no,day_no,archived_at').not('wod_id','is',null)]);if(p.error||l.error)throw p.error||l.error;if(active){setPlans((p.data||[]).filter(x=>!x.archived_at).sort((a,b)=>naturalName(a.title,b.title)));setPlanLinks((l.data||[]).filter(x=>!x.archived_at));setPlanStatus('ready')}}catch{if(active)setPlanStatus('unavailable')}}readPlans();return()=>{active=false}},[staff])
 const planIdsByWod=useMemo(()=>{const allowed=new Set(plans.map(p=>p.id)),m=new Map();for(const l of planLinks){if(!allowed.has(l.program_id))continue;if(!m.has(l.wod_id))m.set(l.wod_id,new Set());m.get(l.wod_id).add(l.program_id)}return m},[plans,planLinks])
 const planOrder=useMemo(()=>{const m=new Map(),allowed=new Set(plans.map(p=>p.id));for(const l of planLinks){if(!allowed.has(l.program_id))continue;const n=l.sequence_no!=null&&Number.isFinite(Number(l.sequence_no))?Number(l.sequence_no):Infinity;const k=l.program_id+':'+l.wod_id;m.set(k,Math.min(m.get(k)??Infinity,n))}return m},[plans,planLinks])
 const selectedPlan=plans.find(p=>p.id===planFilter)
 const folderMode=quickFilter==='plans'&&!selectedPlan
 const visibleFolders=plans.filter(p=>String(p.title||'').toLocaleLowerCase('nn').includes(query.trim().toLocaleLowerCase('nn')))
 const openPlan=id=>{setPlanFilter(id);setQuery('');setCatalogCat('all');setCategoryFilter('all');setFormatFilter('all');setDurationFilter('all');setIntensityFilter('all');setEquipmentFilter('all');setFilter('all');setScope('all');setShowAdvancedFilters(false)}
 useEffect(()=>{let active=true;if(!currentUserId)return;setRecentStatus('loading');async function readRecent(){try{const {data,error}=await supabase.from('workout_logs').select('source_wod_id,workout_date,created_at').eq('member_id',currentUserId).not('source_wod_id','is',null).order('workout_date',{ascending:false}).order('created_at',{ascending:false}).limit(500);if(error)throw error;if(active){setRecentLogs(data||[]);setRecentStatus('ready')}}catch{if(active)setRecentStatus('unavailable')}}readRecent();return()=>{active=false}},[currentUserId,quickFilter])
 const loadSequence=useRef(0)
 async function load(silent=false){
  const requestId=++loadSequence.current
  if(!silent)setLoading(true);setError('')
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser()
   if(userError)throw userError
   const request=supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,is_published,is_archived,created_at,timer_settings,created_by,category').order('created_at',{ascending:false})
   const [w,fav,daily,cls]=await Promise.all([
    request,
    user?supabase.from('wod_favorites').select('wod_id').eq('user_id',user.id).then(data=>data,error=>({error})):Promise.resolve({data:[],error:null}),
    supabase.from('wod_daily_schedules').select('wod_id,scheduled_date').eq('scheduled_date',localDateISO()).is('target_class_id',null).eq('is_published',true).maybeSingle().then(data=>data,error=>({error})),
    staff?supabase.from('classes').select('id,title,starts_at,wod_ids,published').eq('published',true).gte('starts_at',new Date().toISOString()).order('starts_at').limit(50):Promise.resolve({data:[],error:null})
   ])
   if(requestId!==loadSequence.current)return
   if(w.error)throw w.error
   if(cls.error)throw cls.error
   setCurrentUserId(user?.id||'')
   setWods(w.data||[])
   setFavoritesUnavailable(Boolean(fav.error))
   if(!fav.error)setFavorites((fav.data||[]).map(x=>x.wod_id))
   setDailyUnavailable(Boolean(daily.error))
   // Do not display a stale Dagens WOD when only the schedule request failed.
   setDailyWodId(daily.error?null:daily.data?.wod_id||null);setDailyDate(daily.error?null:daily.data?.scheduled_date||null)
   setClasses(cls.data||[])
  }catch(e){
   if(requestId===loadSequence.current)setError('WOD-biblioteket kunne ikkje hentast: '+(e?.message||'Ukjend feil'))
  }finally{
   if(requestId===loadSequence.current)setLoading(false)
  }
 }
 async function retryAvailability(){
  if(availabilityRetryLock.current)return
  availabilityRetryLock.current=true;setAvailabilityRetrying(true)
  try{await load(true)}finally{availabilityRetryLock.current=false;setAvailabilityRetrying(false)}
 }
 useVisibleRefresh(()=>load(true),!staff&&!protectedMode&&!loading&&!busy&&favoriteBusy===null,{interval:30000})
 useEffect(()=>{let active=true;load();async function loadCustomers(){if(!staff){if(active)setCustomersLoading(false);return}if(active)setCustomersLoading(true);try{const {data,error:customerError}=await supabase.from('profiles').select('id,display_name').eq('active',true).order('display_name');if(!active)return;if(customerError)setError('Kundelista kunne ikkje hentast: '+customerError.message);else setCustomers((data||[]).filter(c=>c.id))}catch(e){if(active)setError('Kundelista kunne ikkje hentast: '+(e?.message||'Ukjend feil'))}finally{if(active)setCustomersLoading(false)}}loadCustomers();return()=>{active=false;loadSequence.current++}},[])
 useEffect(()=>{if(focusWodId){setExpanded(focusWodId);onFocusConsumed?.();if(!loading&&!wods.some(w=>w.id===focusWodId)){supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,is_published,is_archived,created_at,timer_settings,created_by,category').eq('id',focusWodId).maybeSingle().then(({data,error:e})=>{if(data&&!e)setWods(rows=>rows.some(w=>w.id===data.id)?rows:[data,...rows]);else if(e)setError('Kunne ikkje opna WOD-kortet: '+e.message)})}}},[focusWodId,loading])
 const filtered=useMemo(()=>wods.filter(w=>{
  if(categoryOf(w)==='CrossFit.com'&&quickFilter!=='category:CrossFit.com')return false
  const minutes=Number(w.duration_minutes)||0
  const intensity=String(w.timer_settings?.workout_schema?.intensity??'')
  return !w.is_archived
   &&(categoryFilter==='all'||categoryOf(w)===categoryFilter)
    &&(catalogCat==='all'||catalogCategory(w)===catalogCat)
    &&(equipmentFilter==='all'||equipmentOf(w).includes(equipmentFilter))
    &&(planFilter==='all'||planIdsByWod.get(w.id)?.has(planFilter))
   &&(staff?(filter==='all'||(filter==='published'?w.is_published:!w.is_published)):true)
   &&(scope==='all'||(scope==='mine'&&w.created_by===currentUserId)||(scope==='standalone'&&!planIdsByWod.has(w.id)))
   &&(quickFilter==='all'||(quickFilter==='recent'&&recentByWod.has(w.id))||(quickFilter==='favorites'&&!favoritesUnavailable&&favorites.includes(w.id))||(quickFilter==='warmup'&&(w.category==='warmup'||['warmup','flow_prep'].includes(categoryOf(w))))||(quickFilter==='benchmark'&&categoryOf(w)==='benchmark')||(quickFilter==='plans'&&planIdsByWod.has(w.id))||(isCustomCollection(quickFilter)&&categoryOf(w)===collectionCategory(quickFilter)))
   &&(formatFilter==='all'||catalogFormats(w).includes(formatFilter))
   &&(durationFilter==='all'||(durationFilter==='short'&&minutes>0&&minutes<15)||(durationFilter==='medium'&&minutes>=15&&minutes<=30)||(durationFilter==='long'&&minutes>30))
   &&(intensityFilter==='all'||intensity===intensityFilter)
   &&(`${w.name} ${w.format} ${w.movements||''} ${staff?w.notes||'':''} ${categoryOf(w)} ${catalogItems(w).map(i=>i.exercise_name||i.name).join(' ')} ${rawEquipmentOf(w).join(' ')} ${compactWodInfo(w).primary.join(' ')} ${compactWodInfo(w).gear.map(g=>g.label).join(' ')}`).toLowerCase().includes(query.trim().toLowerCase())
 }).sort((a,b)=>{const name=()=>naturalName(a.name,b.name);const sequence=()=>{const p=w=>planFilter!=='all'?planFilter:plans.find(x=>planIdsByWod.get(w.id)?.has(x.id))?.id;const pa=p(a),pb=p(b);const n=(w,id)=>planOrder.get(id+':'+w.id)??Infinity;return (plans.findIndex(x=>x.id===pa)-plans.findIndex(x=>x.id===pb))||(n(a,pa)-n(b,pb))||name()};if(planFilter!=='all')return sequence();switch(sortBy){case 'used':return String(recentByWod.get(b.id)||'').localeCompare(String(recentByWod.get(a.id)||''))||name();case 'sequence':return sequence();case 'name':return name();case 'name-desc':return -name();case 'oldest':return String(a.created_at||'').localeCompare(String(b.created_at||''))||name();case 'format':return String(a.format||'').localeCompare(String(b.format||''),'nn')||name();case 'category':return catalogCategories[catalogCategory(a)].localeCompare(catalogCategories[catalogCategory(b)],'nn')||name();case 'short':return (Number(a.duration_minutes)||Infinity)-(Number(b.duration_minutes)||Infinity)||name();case 'long':return (Number(b.duration_minutes)||0)-(Number(a.duration_minutes)||0)||name();default:return String(b.created_at||'').localeCompare(String(a.created_at||''))||name()}}),[wods,query,filter,staff,categoryFilter,quickFilter,formatFilter,durationFilter,intensityFilter,favorites,favoritesUnavailable,currentUserId,catalogCat,equipmentFilter,planFilter,planIdsByWod,planOrder,plans,sortBy,scope,recentByWod])
 const featuredDaily=wods.find(w=>!w.is_archived&&w.id===dailyWodId&&w.is_published&&dailyDate===localDateISO())
 const showFeaturedDaily=viewMode==='list'&&!protectedMode&&!folderMode&&(quickFilter!=='recent'||recentStatus==='ready')&&Boolean(featuredDaily)&&filtered.some(w=>w.id===featuredDaily.id)
 const ordinaryWods=filtered.filter(w=>!showFeaturedDaily||staff&&!simpleMode||w.id!==featuredDaily.id)
 const categoryOptions=useMemo(()=>{const base=['CrossFit.com','warmup','flow_prep','flow_build','daily','standard','benchmark','assessment','rehab','recovery','flow_recovery','other'];const custom=[...new Set(wods.map(categoryOf).filter(x=>!base.includes(x)))];return [...base,...custom]},[wods])
 const formatOptions=useMemo(()=>[...new Set(wods.filter(w=>!w.is_archived).flatMap(catalogFormats))].sort(),[wods])
 const equipmentOptions=useMemo(()=>[...new Set(wods.filter(w=>!w.is_archived).flatMap(equipmentOf))].sort((a,b)=>a.localeCompare(b,'nn')),[wods])
 const activeAdvancedCount=[catalogCat,categoryFilter,formatFilter,durationFilter,intensityFilter,filter,equipmentFilter,scope].filter(value=>value!=='all').length
 useEffect(()=>{if(firstFilter.current){firstFilter.current=false;return}setVisibleCount(36)},[query,categoryFilter,catalogCat,quickFilter,formatFilter,durationFilter,intensityFilter,filter,equipmentFilter,planFilter,sortBy,scope]);
 const actionWod=wods.find(w=>openCardMenu?.endsWith(':'+w.id))
 async function publish(w){if(protectedMode){setNotice('Bruk LIBRARIUM for kontrollert publisering.');return}setBusy(w.id);setError('');const {error:e}=await supabase.from('wods').update({is_published:!w.is_published}).eq('id',w.id);if(e)setError(e.message);else{setWods(rows=>rows.map(x=>x.id===w.id?{...x,is_published:!w.is_published}:x));setNotice(w.is_published?'WOD-en er no berre i PT-biblioteket.':'WOD-en er publisert for medlemmene.')}setBusy('')}
 async function toggleFavorite(w){
  if(favoritesUnavailable||favoriteLock.current)return
  favoriteLock.current=true;setFavoriteBusy(w.id);setFavoriteError('')
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||!user)throw authError||new Error('Logg inn på nytt.')
   const exists=favorites.includes(w.id)
   const result=exists
    ?await supabase.from('wod_favorites').delete().eq('user_id',user.id).eq('wod_id',w.id)
    :await supabase.from('wod_favorites').insert({user_id:user.id,wod_id:w.id})
   if(result.error)throw result.error
   setFavorites(v=>exists?v.filter(id=>id!==w.id):v.includes(w.id)?v:[...v,w.id])
  }catch(e){setFavoriteError('Favoritten kunne ikkje oppdaterast: '+(e?.message||'Ukjend feil'))}
  finally{favoriteLock.current=false;setFavoriteBusy(null)}
 }
 async function addToClass(){
  if(!classWod||!classId||classLinkLock.current)return
  classLinkLock.current=true
  setBusy('class');setError('');setClassLinkError('');setNotice('')
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||!user)throw authError||new Error('Logg inn på nytt.')
   const {data:wodIds,error:addError}=await supabase.rpc('add_wod_to_class',{p_class_id:classId,p_wod_id:classWod.id})
   if(addError)throw addError
   if(!Array.isArray(wodIds)||!wodIds.includes(classWod.id)){
    setClassLinkError('Ikkje stadfesta at WOD-en er lagt til. Prøv att i same gruppetime.')
    return
   }
   setClasses(rows=>rows.map(x=>x.id===classId?{...x,wod_ids:wodIds}:x))
   setNotice(classWod.name+' er lagt til i gruppetimen.')
   setClassWod(null);setClassId('')
  }catch(e){setClassLinkError('Kunne ikkje leggja WOD til gruppetimen: '+(e?.message||'Ukjend feil'))}
  finally{classLinkLock.current=false;setBusy('')}
 }
 async function createSession(){
  if(!sessionWods.length||busy==='session')return
  setBusy('session');setError('');setNotice('')
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||!user)throw authError||new Error('Logg inn på nytt.')
   const {data:sessionId,error:createError}=await supabase.rpc('create_training_session_with_wods',{
    p_name:sessionName.trim()||'Treningsøkt',
    p_session_date:sessionDate||null,
    p_wod_ids:sessionWods
   })
   if(createError)throw createError
   if(!sessionId)throw new Error('Databasen stadfesta ikkje at treningsøkta vart oppretta.')
   setNotice('Treningsøkta er oppretta med '+sessionWods.length+' WOD-ar.')
   setShowSession(false);setSessionWods([]);setSessionName('')
  }catch(e){setError('Kunne ikkje oppretta treningsøkta: '+(e?.message||'Ukjend feil'))}
  finally{setBusy('')}
 }
 async function removeWod(w,{permanent=false}={}){
   if(protectedMode){setNotice('Arkivering og sletting er sperra i verna arbeidsflate. Bruk kontrollert bibliotekshandsaming.');return}
   if(!isAdmin)return
   const ask=permanent
    ? 'Slette «'+w.name+'» PERMANENT? Dette er berre tillate dersom WOD-en ikkje har lagra resultat, tildelingar eller andre koplingar. Ei forkasta økt utan slike koplingar hindrar ikkje sletting. Vel «Fjern frå biblioteket» for å ta vare på historikk.'
    : 'Fjerne «'+w.name+'» frå WOD-biblioteket? Økta blir arkivert, og treningsloggar, PT-tildelingar og PR-ar blir bevarte.'
   if(!window.confirm(ask))return
   setBusy(w.id);setError('');setNotice('')
   try{
     if(permanent){
       // Fail closed: a complete dependency check is required for destructive removal,
       // but never required for safe archiving.
       const checks=await Promise.all([
        supabase.from('pt_wod_assignments').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('workout_logs').select('*',{count:'exact',head:true}).eq('source_wod_id',w.id),
        supabase.from('wod_favorites').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('class_live_sessions').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('class_live_sessions').select('*',{count:'exact',head:true}).contains('wod_ids',JSON.stringify([w.id])),
        supabase.from('classes').select('*',{count:'exact',head:true}).contains('wod_ids',JSON.stringify([w.id])),
        supabase.from('pt_sessions').select('*',{count:'exact',head:true}).contains('wod_ids',[w.id]),
        supabase.from('pt_program_sessions').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('training_session_wods').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('class_session_wod_completions').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('daily_wod').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
        supabase.from('wod_daily_schedules').select('*',{count:'exact',head:true}).eq('wod_id',w.id),
       ])
       const failedCheck=checks.find(x=>x.error)
       if(failedCheck)throw new Error('Kan ikkje stadfesta at WOD-en er ubrukt: '+(failedCheck.error.message||'Kontrollfeil')+'. Ingen WOD er sletta.')
       if(checks.some(x=>(x.count||0)>0))throw new Error('Denne WOD-en er i bruk eller har historikk. Bruk «Fjern frå biblioteket» for å bevara alle koplingar.')
       // Composite references are JSON snapshots. Do not delete a referenced source WOD.
       const {data:composites,error:compositesError}=await supabase.from('wods').select('id,timer_settings').eq('format','Samansett økt')
       if(compositesError)throw new Error('Kunne ikkje kontrollera samansette økter. Arkiver i staden.')
       const referenced=(composites||[]).some(row=>row.id!==w.id&&[...(row.timer_settings?.workout_schema?.composite_blocks||[]),...(row.timer_settings?.workout_schema?.wod_engine?.blocks||[])].some(block=>block.source_wod_id===w.id||block.sourceWodId===w.id))
       if(referenced)throw new Error('WOD-en er nytta i ei samansett økt. Arkiver i staden for å slette permanent.')
       const {data,error:e}=await supabase.from('wods').delete().eq('id',w.id).select('id').maybeSingle()
       if(e||!data)throw e||new Error('Databasen stadfesta ikkje slettinga. Prøv arkivering.')
       setNotice('Den ubrukte WOD-en er sletta permanent.')
     }else{
       const {data,error:e}=await supabase.from('wods').update({is_archived:true,is_published:false}).eq('id',w.id).select('id').maybeSingle()
       if(e||!data)throw e||new Error('Arkiveringa vart ikkje stadfesta. WOD-en er ikkje fjerna.')
       setNotice('WOD-en er fjerna frå biblioteket. Eksisterande loggar og PT-koplingar er bevarte.')
     }
     setWods(rows=>rows.filter(x=>x.id!==w.id))
     setExpanded(value=>value===w.id?null:value)
   }catch(e){setError(e.message||'Kunne ikkje fjerna WOD-en.')}
   finally{setBusy('')}
 }
 function toggleSession(id){setSessionWods(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id])}
 return <div ref={rootRef} className={protectedMode?"wk-wod-library":simpleMode?"wod-library-page simple-wod-library":"wod-library-page"}><div className="wod-library-compact-heading"><div className="gg-wod-heading-label"><strong role="heading" aria-level={3}>WOD-bibliotek</strong><span aria-live="polite">{folderMode?visibleFolders.length+' planar':filtered.length+' WOD-ar'}</span></div>{headerActions}</div>
 {error&&<div className="auth-error">{error}</div>}{notice&&<div className="auth-message">{notice}</div>}
 {dailyUnavailable&&<div className="gg-lib-daily-status">
  <small role="status">Dagens WOD kunne ikkje hentast. Resten av biblioteket er tilgjengeleg.</small>
  <button type="button" className="text-button" aria-label="Prøv å henta Dagens WOD på nytt" disabled={availabilityRetrying} onClick={retryAvailability}>{availabilityRetrying?'Hentar …':'Prøv på nytt'}</button>
 </div>}
 {favoritesUnavailable&&<div className="gg-lib-daily-status">
  <small role="status">Favorittane kunne ikkje hentast. Du kan framleis opna øktene.</small>
  <button type="button" className="text-button" aria-label="Prøv å henta favorittane på nytt" disabled={availabilityRetrying} onClick={retryAvailability}>{availabilityRetrying?'Hentar …':'Prøv på nytt'}</button>
 </div>}
 {showFeaturedDaily&&!loading&&<DailyWodStrip wod={featuredDaily} date={dailyDate} onOpen={id=>{setExpanded(id);setOpenCardMenu(null)}}/>}
 {protectedMode?<section className="wk-panel wk-library-toolbar" aria-label="Bibliotekfilter på PC"><label>Søk WOD<input aria-label="Søk WOD" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Namn eller øving"/></label><label>Samling<select value={quickFilter} onChange={e=>{changeCollection(e.target.value);setQuery('')}}>{[['all','Alle WOD-ar'],['favorites','Favorittar'],['recent','Nylege'],['warmup','Oppvarming'],['benchmark','Benchmark-WOD'],...(planStatus==='ready'?[['plans','Treningsplanar']]:[]),...categoryOptions.filter(id=>!['warmup','benchmark','daily'].includes(id)).map(id=>[customCollectionPrefix+id,categoryLabel(id)])].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Format<select value={formatFilter} onChange={e=>setFormatFilter(e.target.value)}>{['all',...formatOptions].map(v=><option key={v} value={v}>{v==='all'?'Alle':v}</option>)}</select></label><label>Utstyr<select value={equipmentFilter} onChange={e=>setEquipmentFilter(e.target.value)}>{['all',...equipmentOptions].map(v=><option key={v} value={v}>{v==='all'?'Alt utstyr':v}</option>)}</select></label><label>Synlegheit<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Alle</option><option value="private">Berre PT/admin</option><option value="published">Publisert</option></select></label><label>Varigheit<select value={durationFilter} onChange={e=>setDurationFilter(e.target.value)}>{[['all','Alle'],['short','Under 15 min'],['medium','15–30 min'],['long','Over 30 min']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Intensitet<select value={intensityFilter} onChange={e=>setIntensityFilter(e.target.value)}>{[['all','Alle'],['1','Kontrollert'],['2','Utfordrande'],['3','Høg']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Treningsform<select value={catalogCat} onChange={e=>setCatalogCat(e.target.value)}><option value="all">Alle</option>{Object.entries(catalogCategories).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Eigarskap<select value={scope} onChange={e=>setScope(e.target.value)}><option value="all">Alle WOD-ar</option><option value="mine">Mine WOD-ar</option>{planStatus==='ready'&&<option value="standalone">Utan treningsplan</option>}</select></label><label>Sorter<select value={planFilter!=='all'?'sequence':sortBy} disabled={planFilter!=='all'} onChange={e=>changeSort(e.target.value)}>{[...(quickFilter==='plans'?[['sequence','Øktrekkje']]:[]),...(quickFilter==='recent'?[['used','Sist brukt']]:[]),['newest','Nyaste'],['oldest','Eldste'],['name','A–Å'],['name-desc','Å–A'],['format','Format'],['category','Kategori'],['short','Kortaste'],['long','Lengste']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button type="button" className="wk-secondary" onClick={()=>{changeCollection('all');setQuery('')}}>Nullstill filter</button></section>:<div className={simpleMode?"wod-library-toolbar simple-wod-toolbar":"wod-library-toolbar wod-library-compact-toolbar"}>
  <div className="gg-lib-searchbar"><div className="wod-search"><Search size={18}/><input ref={searchRef} aria-label="Søk WOD" value={query} inputMode={miniKeys?'none':'search'} onChange={e=>setQuery(e.target.value)} placeholder={folderMode?"Søk etter treningsplan …":"Finn WOD, namn eller øving …"}/>{query&&<button type="button" aria-label="Tøm søk" onClick={()=>setQuery('')}><X size={17}/></button>}<button type="button" aria-label="Lite WOD-søkjetastatur" aria-pressed={miniKeys} onClick={()=>{searchRef.current?.blur();setMiniKeys(v=>!v)}}><Keyboard size={18}/></button></div><button type="button" className="gg-lib-filter-trigger" aria-label="Vis fleire filter" aria-expanded={showAdvancedFilters} onClick={()=>{setMiniKeys(false);setShowAdvancedFilters(true)}}><SlidersHorizontal size={20}/>{activeAdvancedCount+(quickFilter!=='all'&&!['favorites','recent'].includes(quickFilter)?1:0)>0&&<span className="gg-lib-filter-dot" aria-hidden="true"/>}</button></div>
  {(activeAdvancedCount>0||quickFilter!=='all')&&<div className="gg-lib-applied-summary" role="group" aria-label="Aktive filter"><small>{filtered.length} treff · {activeAdvancedCount+(quickFilter!=='all'?1:0)} aktive val</small><button type="button" className="text-button" onClick={()=>{changeCollection('all');setShowAdvancedFilters(false)}}>Nullstill filter</button></div>}
  {miniKeys&&<div className="gg-ce-keyboard" role="group" aria-label="Kompakt WOD-søkjetastatur">{['qwertyuiopå','asdfghjkløæ','zxcvbnm'].map(row=><div key={row}>{[...row].map(k=><button type="button" key={k} onClick={()=>setQuery(v=>v+k)}>{k}</button>)}{row.startsWith('z')&&<button type="button" aria-label="Slett teikn" onClick={()=>setQuery(v=>v.slice(0,-1))}><Delete size={16}/></button>}</div>)}<div><button type="button" onClick={()=>setQuery(v=>v+' ')}>Mellomrom</button><button type="button" onClick={()=>setMiniKeys(false)}>Vis treff</button></div></div>}
  <div className="gg-lib-quickbar" role="group" aria-label="Hurtigval WOD">
    <button type="button" aria-pressed={quickFilter==='all'} onClick={()=>{changeCollection('all');setShowAdvancedFilters(false)}}>Alle</button>
    <button type="button" aria-label="Favorittar" aria-pressed={quickFilter==='favorites'} onClick={()=>changeCollection('favorites')}><Star size={19}/></button>
    <button type="button" aria-label="Nylege" aria-pressed={quickFilter==='recent'} onClick={()=>changeCollection('recent')}><History size={19}/></button>
    {!folderMode&&<><select aria-label="Sorter WOD" value={planFilter!=='all'?'sequence':sortBy} disabled={planFilter!=='all'} onChange={e=>changeSort(e.target.value)}>{[...(quickFilter==='plans'?[['sequence','Øktrekkje']]:[]),...(quickFilter==='recent'?[['used','Sist brukt']]:[]),['newest','Nyaste'],['oldest','Eldste'],['name','A–Å'],['name-desc','Å–A'],['format','Format'],['category','Kategori'],['short','Kortaste'],['long','Lengste']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button type="button" aria-label="Byt listevisning" title={viewMode==='grid'?'Vis liste':'Vis kort'} onClick={()=>setViewMode(v=>v==='grid'?'list':'grid')}>{viewMode==='grid'?<List size={19}/>:<LayoutGrid size={19}/>}</button></>}
  </div>
  {showAdvancedFilters&&createPortal(<dialog className="gg-lib-filter-dialog" ref={filtersDialog} aria-label="Filter" onCancel={e=>{e.preventDefault();setShowAdvancedFilters(false)}}><header><SlidersHorizontal size={20}/><strong>Filter</strong><button type="button" aria-label="Lukk filter" onClick={()=>setShowAdvancedFilters(false)}><X size={21}/></button></header><div className="gg-lib-filter-body">
    <details open><summary><Folder size={18}/><span>Samlingar</span><small>{quickFilter==='all'?'Alle':quickFilter==='plans'?'Treningsplanar':quickFilter==='benchmark'?'Benchmark-WOD':isCustomCollection(quickFilter)?categoryLabel(collectionCategory(quickFilter)):categoryLabel(quickFilter)}</small></summary><div className="gg-lib-filter-options" role="group" aria-label="Samlingar">{[['all','Alle WOD-ar'],['warmup','Oppvarming'],['benchmark','Benchmark-WOD'],...(planStatus==='ready'?[['plans','Treningsplanar']]:[]),...categoryOptions.filter(id=>!['warmup','benchmark','daily'].includes(id)).map(id=>[customCollectionPrefix+id,categoryLabel(id)])].filter(([id])=>id===customCollectionPrefix+'CrossFit.com'||!isCustomCollection(id)||wods.some(w=>!w.is_archived&&(staff||w.is_published)&&categoryOf(w)===collectionCategory(id))).map(([id,label])=><button type="button" key={id} aria-pressed={quickFilter===id} onClick={()=>{changeCollection(id);setQuery('')}}>{label}</button>)}</div>{staff&&planStatus==='unavailable'&&<small>Plansamlingar er ikkje tilgjengelege no.</small>}</details>
    {!folderMode&&<><details><summary><Dumbbell size={18}/><span>Format</span><small>{formatFilter==='all'?'Alle':formatFilter}</small></summary><div className="gg-lib-filter-options" role="group" aria-label="Format">{['all',...formatOptions].map(v=><button type="button" key={v} aria-pressed={formatFilter===v} onClick={()=>setFormatFilter(v)}>{v==='all'?'Alle':v}</button>)}</div></details>
    <details><summary><Clock3 size={18}/><span>Varigheit</span><small>{({all:'Alle',short:'Under 15 min',medium:'15–30 min',long:'Over 30 min'})[durationFilter]}</small></summary><div className="gg-lib-filter-options" role="group" aria-label="Varigheit">{[['all','Alle'],['short','Under 15 min'],['medium','15–30 min'],['long','Over 30 min']].map(([id,label])=><button type="button" key={id} aria-pressed={durationFilter===id} onClick={()=>setDurationFilter(id)}>{label}</button>)}</div></details>
    <details><summary><Dumbbell size={18}/><span>Utstyr</span><small>{equipmentFilter==='all'?'Alt utstyr':equipmentFilter}</small></summary><div className="gg-lib-filter-options" role="group" aria-label="Utstyr">{['all',...equipmentOptions].map(v=><button type="button" key={v} aria-pressed={equipmentFilter===v} onClick={()=>setEquipmentFilter(v)}>{v==='all'?'Alt utstyr':v}</button>)}</div></details>
    <details><summary><span>Intensitet</span><small>{({all:'Alle',1:'Kontrollert',2:'Utfordrande',3:'Høg'})[intensityFilter]}</small></summary><div className="gg-lib-filter-options" role="group" aria-label="Intensitet">{[['all','Alle'],['1','Kontrollert'],['2','Utfordrande'],['3','Høg']].map(([id,label])=><button type="button" key={id} aria-pressed={intensityFilter===id} onClick={()=>setIntensityFilter(id)}>{label}</button>)}</div></details>
    <details><summary><SlidersHorizontal size={18}/><span>Avansert</span></summary><div className="gg-lib-advanced"><label>Treningsform<select aria-label="Kategori" value={catalogCat} onChange={e=>setCatalogCat(e.target.value)}><option value="all">Alle treningsformer</option>{Object.entries(catalogCategories).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>{staff&&<><label>Eigarskap<select aria-label="Avgrensing" value={scope} onChange={e=>setScope(e.target.value)}><option value="all">Alle WOD-ar</option><option value="mine">Mine WOD-ar</option>{planStatus==='ready'&&<option value="standalone">Utan treningsplan</option>}</select></label><label>Synlegheit<select aria-label="Publiseringsstatus" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All synlegheit</option><option value="private">Berre PT/admin</option><option value="published">Publisert</option></select></label></>}</div></details></>}
  </div><footer><button type="button" className="primary-button" onClick={()=>setShowAdvancedFilters(false)}>{folderMode?'Vis '+visibleFolders.length+' planar':'Vis '+ordinaryWods.length+' WOD-ar'}</button><button type="button" className="gg-lib-reset" onClick={()=>{changeCollection('all');setQuery('');setCategoryFilter('all');setCatalogCat('all');setScope('all');setFormatFilter('all');setDurationFilter('all');setIntensityFilter('all');setFilter('all');setEquipmentFilter('all');setPlanFilter('all')}}>Nullstill filter</button></footer></dialog>,document.body)}
  </div>}
  {showSession&&<form className="booking-create" onSubmit={e=>{e.preventDefault();createSession()}}><h4>Ny treningsøkt · {sessionWods.length} WOD-ar valde</h4><label>Namn på økta<input value={sessionName} onChange={e=>setSessionName(e.target.value)} placeholder="t.d. Styrke + kondisjon"/></label><label>Dato<input type="date" value={sessionDate} onChange={e=>setSessionDate(e.target.value)}/></label><p>Vel WOD-ar med «Legg til i økt» på korta under. Du kan endra rekkjefølgja seinare.</p><button className="primary-button" disabled={!sessionWods.length||busy==='session'}>Opprett økt med {sessionWods.length} WOD-ar</button><button type="button" className="secondary-button" onClick={()=>setShowSession(false)}>Avbryt</button></form>}
 {quickFilter===customCollectionPrefix+'CrossFit.com'&&<CrossFitCollection wods={wods}/>}
 {quickFilter==='benchmark'&&<div className="librarium-plan-heading"><button type="button" className="librarium-folder-back" onClick={()=>{changeCollection('all');setQuery('');setShowAdvancedFilters(false)}} aria-label="Tilbake til WOD-bibliotek">‹</button><Folder size={17}/><strong>Benchmark-WOD</strong><small>{ordinaryWods.length} WOD-ar</small></div>}
 {isCustomCollection(quickFilter)&&<div className="librarium-plan-heading"><button type="button" className="librarium-folder-back" onClick={()=>{changeCollection('all');setQuery('');setShowAdvancedFilters(false)}} aria-label="Tilbake til WOD-bibliotek">‹</button><Folder size={17}/><strong>{categoryLabel(collectionCategory(quickFilter))}</strong><small>{ordinaryWods.length} WOD-ar</small></div>}
 {selectedPlan&&<div className="librarium-plan-heading"><button type="button" className="librarium-folder-back" onClick={()=>{setPlanFilter('all');setQuery('');setShowAdvancedFilters(false)}} aria-label="Tilbake til treningsplanar">‹</button><Folder size={17}/><strong>{selectedPlan.title}</strong><small>{ordinaryWods.length} WOD-ar</small></div>}
 {(loading||(quickFilter==='recent'&&recentStatus==='loading'))?<div className="training-state"><LoaderCircle className="spin"/> Hentar WOD-bibliotek …</div>:quickFilter==='favorites'&&favoritesUnavailable?<div className="empty-state">Favorittane er mellombels utilgjengelege.</div>:quickFilter==='recent'&&recentStatus==='unavailable'?<div className="empty-state">Kunne ikkje henta nylege økter frå treningsloggen.</div>:folderMode?<section className="librarium-folders" aria-label="Treningsplanmapper"><div className="librarium-folder-caption">Treningsplanar</div>{visibleFolders.length?visibleFolders.map(p=>{const count=wods.filter(w=>!w.is_archived&&planIdsByWod.get(w.id)?.has(p.id)).length;return <button type="button" key={p.id} className="librarium-folder-entry" onClick={()=>openPlan(p.id)}><Folder size={22}/><strong>{p.title}</strong><small>{count} WOD-ar</small><ChevronRight size={17}/></button>}):<div className="empty-state">{query?'Ingen planar samsvarar med søket.':'Ingen treningsplanar enno.'}</div>}</section>:ordinaryWods.length&&protectedMode?<div className="wk-library-work"><section className="wk-panel wk-library-list"><div className="wk-row"><h3>WOD-register</h3><span>{ordinaryWods.length} treff</span></div><div className="wk-tablewrap"><table aria-label="WOD-register på PC"><thead><tr><th>Namn</th><th>Format</th><th>Min</th><th>Øvingar</th><th>Status</th><th>Handling</th></tr></thead><tbody>{ordinaryWods.map(w=><tr key={w.id} data-selected={expanded===w.id}><td><button type="button" className="wk-table-link" onClick={()=>setExpanded(w.id)}>{w.name}</button>{dailyWodId===w.id&&<small>Dagens WOD</small>}</td><td>{w.format}</td><td>{w.duration_minutes||'–'}</td><td>{catalogItems(w).length}</td><td>{w.is_published?'Publisert':'Privat'}</td><td><button type="button" className="wk-secondary" aria-label={'Handlingar: '+w.name} onClick={()=>setOpenCardMenu('use:'+w.id)}>Handlingar</button></td></tr>)}</tbody></table></div></section><aside className="wk-panel wk-library-inspector" aria-label="WOD-eigenskapar">{(()=>{const w=wods.find(x=>x.id===expanded);if(!w)return <p>Vel ein WOD i registeret for å sjå programmeringa.</p>;return <><h3>{w.name}</h3><small>{w.format} · {categoryLabel(categoryOf(w))}</small><div className="wk-library-actions">{isAdmin&&<button type="button" className="wk-primary" onClick={()=>onEditWod?.(w.id)}>Rediger</button>}{isAdmin&&onCopyWod&&<button type="button" className="wk-secondary" onClick={()=>onCopyWod(w.id)}>Kopier</button>}{onPreview&&w.timer_settings?.workout_schema&&<button type="button" className="wk-secondary" onClick={()=>onPreview(w)}>Tablet Lab</button>}<button type="button" className="wk-secondary" onClick={()=>setOpenCardMenu('use:'+w.id)}>Fleire handlingar</button></div>{cardParts(w).map(p=><section key={p.id}><h4>{p.title} · {p.formatLabel||p.format}</h4>{p.instruction&&<p>{p.instruction}</p>}<table aria-label={'Dosering '+p.title}><thead><tr><th>Øving</th><th>RX</th><th>Scaled</th><th>Foundation</th></tr></thead><tbody>{(p.items||[]).map((item,i)=><tr key={i}><td>{item.exercise_name||item.name}</td>{['rx','scaled','foundation'].map(level=><td key={level}>{cardDose(item,level,true,doseVariant)}</td>)}</tr>)}</tbody></table></section>)}{w.notes&&<p>{w.notes}</p>}</>})()}</aside></div>:ordinaryWods.length?<><div className={'librarium-grid '+(viewMode==='list'?'librarium-list':'')}>
   {ordinaryWods.slice(0,visibleCount).map(w=>{const parts=cardParts(w),items=catalogItems(w),mins=Number(w.duration_minutes)||0;const f=family(w.format)||'WOD';const color=/AMRAP/i.test(f)?'amrap':f==='EMOM'?'emom':/for time/i.test(f)?'fortime':parts.length>1?'multi':/intervall|tabata/i.test(f)?'interval':'other';if(viewMode==='grid')return <CompactLibraryCard key={w.id} wod={w} color={color} daily={dailyWodId===w.id} favorite={favorites.includes(w.id)} favoriteBusy={favoriteDisabled} privateWod={staff&&!w.is_published} benchmark={categoryOf(w)==='benchmark'} planned={planIdsByWod.has(w.id)} onOpen={()=>{setExpanded(w.id);setOpenCardMenu(null)}} onFavorite={()=>toggleFavorite(w)} onActions={()=>setOpenCardMenu('use:'+w.id)}/>;const equipment=compactWodInfo(w).gear.map(entry=>entry.label);return <article key={w.id} className={'librarium-tile tone-'+color}>
    <button type="button" className="librarium-open" onClick={()=>{setExpanded(w.id);setOpenCardMenu(null)}} aria-label={'Opna WOD-kort: '+w.name} title={w.name}>
    <span className="librarium-format"><span>{parts.length>1?<Layers size={13}/>:<Clock3 size={13}/>} {parts.length>1?'Fleirdelt':f}</span><span className="librarium-flags">{dailyWodId===w.id&&<CalendarDays size={13}/>}</span></span>
    <strong className="librarium-name">{w.name}</strong>
    <span className="librarium-number">{mins>0?mins:parts.length>1?parts.length:items.length||'–'} <small>{mins>0?'min':parts.length>1?'delar':'øvingar'}</small></span>
    <span className="librarium-footer"><span title={equipment.join(', ')}>{equipment.length>0?<Dumbbell size={13}/>:null}{parts.length>1?parts.length+' delar':items.length?items.length+' øv.':''}</span><span className="librarium-flags">{categoryOf(w)==='benchmark'&&<span title="Benchmark">PR</span>}{planIdsByWod.has(w.id)&&<BookOpen size={13}/>} {staff&&!w.is_published&&<EyeOff size={13}/>}</span></span>
    </button><div className="gg-wod-tile-actions"><button type="button" className="gg-favorite-toggle" aria-label={(favorites.includes(w.id)?'Fjern favoritt: ':'Merk som favoritt: ')+w.name} aria-pressed={favorites.includes(w.id)} disabled={favoriteDisabled} onClick={()=>toggleFavorite(w)}><Star size={20} fill={favorites.includes(w.id)?'currentColor':'none'}/></button><button type="button" className="librarium-more" aria-label={'Handlingar: '+w.name} onClick={()=>setOpenCardMenu('use:'+w.id)}><MoreHorizontal size={20}/></button></div>
   </article>})}
  </div>{ordinaryWods.length>visibleCount&&<button type="button" className="secondary-button" onClick={()=>setVisibleCount(v=>v+36)}>Vis fleire ({ordinaryWods.length-visibleCount})</button>}</>:showFeaturedDaily?null:<div className="empty-state"><p>{query.trim()?'Ingen WOD-ar samsvarar med søket.':quickFilter==='favorites'?'Ingen favorittar i dette utvalet.':quickFilter==='recent'?'Ingen nyleg gjennomførte WOD-ar i dette utvalet.':'Ingen WOD-ar i dette utvalet.'}</p>{query.trim()&&<button type="button" className="text-button" onClick={()=>{setQuery('');searchRef.current?.focus()}}>Tøm søket</button>}</div>}
  {!protectedMode&&expanded&&wods.some(w=>w.id===expanded)&&<WodCard key={expanded} favorite={favorites.includes(expanded)} favoriteBusy={favoriteDisabled} favoriteError={favoriteError} onFavorite={()=>toggleFavorite(wods.find(w=>w.id===expanded))} doseVariant={doseVariant} wod={wods.find(w=>w.id===expanded)} memberId={currentUserId} staff={staff} onOpenWorkout={onOpenWorkout?log=>{const id=expanded;setExpanded(null);onOpenWorkout(log,()=>setExpanded(id))}:undefined} onClose={()=>setExpanded(null)} onLaunch={()=>{const id=expanded;setExpanded(null);onLaunchWod?.(id)}} onRegister={directTraining&&onRegisterWod?()=>{const id=expanded;setExpanded(null);onRegisterWod(id)}:undefined} onPlan={staff&&!simpleMode&&directTraining&&!protectedMode?()=>{const w=wods.find(item=>item.id===expanded);setExpanded(null);if(w)setTrainingEntry({wod:w,mode:'plan'})}:undefined} onEdit={isAdmin?()=>{const id=expanded;setExpanded(null);onEditWod?.(id)}:undefined} onEditTarget={isAdmin&&!protectedMode?target=>{const id=expanded;setExpanded(null);onEditWod?.(id,target)}:undefined} onActions={()=>{const id=expanded;setExpanded(null);setOpenCardMenu('use:'+id)}}/>}
  {favoriteError&&!expanded&&<p className="auth-error" role="alert">{favoriteError}</p>}
  {actionWod&&(()=>{const w=actionWod,adminMenuOpen=staff&&!simpleMode,useMenuOpen=staff&&!simpleMode;return <div className="modal-backdrop" onClick={()=>setOpenCardMenu(null)}><section className="librarium-actions" role="dialog" aria-modal="true" aria-label={'Handlingar for '+w.name} onClick={e=>e.stopPropagation()}><div className="librarium-action-head"><h4>{w.name}</h4><button type="button" className="icon-button" onClick={()=>setOpenCardMenu(null)} aria-label="Lukk">×</button></div><button type="button" className="secondary-button" disabled={favoriteDisabled} aria-pressed={favorites.includes(w.id)} onClick={()=>toggleFavorite(w)}><Star size={17}/> {favorites.includes(w.id)?'Fjern frå favorittar':'Legg til favorittar'}</button>
  {useMenuOpen&&<div className="wod-card-action-panel wod-card-use-panel" aria-label={'Bruk '+w.name}><small className="librarium-menu-label">BRUK WOD</small>{directTraining&&!protectedMode&&onRegisterWod&&<button type="button" onClick={()=>{setOpenCardMenu(null);onRegisterWod(w.id)}}><History size={17}/> Etterregistrer resultat</button>}{directTraining&&!protectedMode&&onPrepareSynchron&&<button type="button" onClick={()=>{setOpenCardMenu(null);setTrainingEntry({wod:w,mode:'now'})}}>Fellesøkt med andre</button>}
     {directTraining&&!protectedMode&&<button type="button" onClick={()=>{setOpenCardMenu(null);setExpanded(w.id)}}><Play size={17}/> Opna WOD-kort</button>}
     <button type="button" onClick={()=>{setOpenCardMenu(null);toggleSession(w.id);setShowSession(true)}}><Layers size={17}/>{sessionWods.includes(w.id)?'Fjern frå økt':'Legg til i økt'}</button>
     <button type="button" disabled={busy==='assign'} onClick={()=>{setOpenCardMenu(null);setError('');setNotice('');setWeekPlanner({wod:w,mode:'assign'})}}><UserPlus size={17}/> Tildel til kunde</button>
     <button type="button" onClick={()=>{setOpenCardMenu(null);setClassWod(w);setClassId('');setClassLinkError('')}}><CalendarDays size={17}/> Gruppetime</button>
     <button type="button" disabled={busy==='daily'} onClick={()=>{setOpenCardMenu(null);setWeekPlanner({wod:w,mode:'daily'})}}><CalendarDays size={17}/> Planlegg dagens WOD</button>
    </div>}
   
  {adminMenuOpen&&<div className="wod-card-action-panel" aria-label={'Administrer '+w.name}><small className="librarium-menu-label">ADMINISTRASJON</small>
      {protectedMode&&onPreview&&w.timer_settings?.workout_schema&&<button type="button" onClick={()=>{setOpenCardMenu(null);onPreview(w)}}>Førehandsvis i Tablet Lab</button>}{isAdmin&&<button type="button" onClick={()=>{setOpenCardMenu(null);onEditWod?.(w.id)}}><Edit3 size={17}/> Rediger</button>}{isAdmin&&onCopyWod&&<button type="button" onClick={()=>{setOpenCardMenu(null);onCopyWod(w.id)}}>Lag kopi som kladd</button>}
      <button type="button" disabled={busy===w.id} onClick={()=>{setOpenCardMenu(null);publish(w)}}>{w.is_published?<EyeOff size={17}/>:<Eye size={17}/>} {w.is_published?'Trekk tilbake':'Publiser'}</button>
      {isAdmin&&!protectedMode&&<small className="librarium-menu-label danger">ARKIV OG SLETTING</small>}{isAdmin&&!protectedMode&&<button type="button" className="wod-card-danger-action" disabled={busy===w.id} onClick={()=>{setOpenCardMenu(null);removeWod(w)}}><Archive size={17}/> Fjern frå biblioteket</button>}
      {isAdmin&&!protectedMode&&<button type="button" className="wod-card-danger-action" disabled={busy===w.id} onClick={()=>{setOpenCardMenu(null);removeWod(w,{permanent:true})}}><Trash2 size={17}/> Slett WOD permanent</button>}
     </div>}
    
  </section></div>})()}
  {weekPlanner&&<WodWeekPlanner key={weekPlanner.wod.id+':'+weekPlanner.mode} initialWod={weekPlanner.wod} initialMode={weekPlanner.mode} onClose={()=>setWeekPlanner(null)} onSaved={()=>load(true)}/>}
  {trainingEntry&&<LibraryTrainingEntry key={trainingEntry.wod.id+':'+trainingEntry.mode} wod={trainingEntry.wod} mode={trainingEntry.mode} members={customers} actorId={currentUserId} onPrepareSynchron={onPrepareSynchron} onClose={()=>setTrainingEntry(null)} onLaunch={()=>{const id=trainingEntry.wod.id;setTrainingEntry(null);onLaunchWod?.(id)}} onSaved={message=>{setTrainingEntry(null);setNotice(message)}}/>}
  {classWod&&<div className="modal-backdrop" role="presentation" onClick={()=>busy!=='class'&&setClassWod(null)}><form className="booking-create wod-link-modal" role="dialog" aria-modal="true" aria-labelledby="class-wod-title" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();addToClass()}}><div className="assign-wod-modal-head"><div><span className="section-kicker">WOD · GRUPPETIME</span><h4 id="class-wod-title">Legg «{classWod.name}» til gruppetime</h4></div><button type="button" className="icon-button" disabled={busy==='class'} onClick={()=>setClassWod(null)} aria-label="Lukk">×</button></div><label>Vel gruppetime<select required value={classId} onChange={e=>{setClassId(e.target.value);setClassLinkError('')}} disabled={busy==='class'}><option value="">Vel komande gruppetime …</option>{classes.map(x=><option key={x.id} value={x.id}>{x.title} · {new Date(x.starts_at).toLocaleString('nn-NO',{dateStyle:'medium',timeStyle:'short'})}</option>)}</select></label>{classLinkError&&<p className="auth-error" role="alert">{classLinkError}</p>}{!classes.length&&<p>Ingen publiserte komande gruppetimar funne.</p>}<div className="wizard-stage-actions"><button type="button" className="secondary-button" disabled={busy==='class'} onClick={()=>setClassWod(null)}>Avbryt</button><button type="submit" className="primary-button" disabled={!classId||busy==='class'}>{busy==='class'?'Lagrar …':'Legg til i gruppetime'}</button></div></form></div>}
 </div>
}

