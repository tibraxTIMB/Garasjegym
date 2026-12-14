import {useEffect,useRef,useState} from 'react'
import {BookOpen,WandSparkles,Plus,ClipboardList,ChevronRight} from 'lucide-react'
import WodDraftWorkspace,{readDraftWorkspace} from './WodDraftWorkspace.jsx'
import WodBuilder from './WodBuilder.jsx'
import WodLibrary from './WodLibrary.jsx'
import './wod-compact.css'

export default function WodHub({doseVariant='common',onLaunchWod,onRegisterWod,onOpenWorkout,staff,isAdmin=false,focusWodId=null,onFocusConsumed,simpleMode=false,launchAssignmentId=null,launchClassSessionId=null,initialImportedWod=null,onImportConsumed,initialBuilder=false,onBuilderConsumed,initialEditRequest=null,onEditRequestConsumed,officeMode=false,onPreview,onStage,projectDraft=null,onProjectExit,onPrepareSynchron,contextRef,contextOwner=''}){
 const ownContext=useRef(null),libraryContext=contextRef||ownContext
 const [tab,setTab]=useState((initialImportedWod&&isAdmin)||((initialBuilder||initialEditRequest||projectDraft)&&staff)?'builder':'library')
 useEffect(()=>{if(initialBuilder&&staff){setTab('builder');onBuilderConsumed?.()}},[initialBuilder,staff])
 const draftWorkspaceEnabled=!!staff&&!officeMode&&!launchAssignmentId&&!launchClassSessionId&&!!contextOwner
 const [sessionDraftId,setSessionDraftId]=useState(null)
 const [draftWorkspace,setDraftWorkspace]=useState(()=>draftWorkspaceEnabled?readDraftWorkspace(contextOwner):{rows:[],error:''})
 const refreshDrafts=()=>setDraftWorkspace(draftWorkspaceEnabled?readDraftWorkspace(contextOwner):{rows:[],error:''})
 useEffect(()=>{refreshDrafts()},[tab,contextOwner,draftWorkspaceEnabled])
 const [editTarget,setEditTarget]=useState(null)
 const [editWodId,setEditWodId]=useState(initialEditRequest?.id||null),[copyMode,setCopyMode]=useState(!!initialEditRequest?.copy)
 useEffect(()=>{if(initialEditRequest?.id&&staff){setEditTarget(null);setEditWodId(initialEditRequest.id);setCopyMode(!!initialEditRequest.copy);setTab('builder');onEditRequestConsumed?.()}},[initialEditRequest,staff])
 function editWod(id,target=null){if(libraryContext.current?.owner===contextOwner)libraryContext.current={...libraryContext.current,expanded:id};setEditTarget(target);setCopyMode(false);setEditWodId(id);setTab('builder')}
 function copyWod(id){if(libraryContext.current?.owner===contextOwner)libraryContext.current={...libraryContext.current,expanded:id};setEditTarget(null);setCopyMode(true);setEditWodId(id);setTab('builder')}
 if(officeMode&&projectDraft)return <WodBuilder officeMode projectDraft={projectDraft} onStage={onStage} onPreview={onPreview} onCancel={onProjectExit}/>;
 function saved(){setCopyMode(false);setEditWodId(null);setEditTarget(null);setSessionDraftId(null);setTab('library')}
 function openDraft(id){setEditTarget(null);setEditWodId(null);setCopyMode(false);setSessionDraftId(id);setTab('builder')}
 function newDraft(){openDraft(draftWorkspaceEnabled?crypto.randomUUID():null)}
 function exitBuilder(){const next=draftWorkspaceEnabled&&!editWodId&&!copyMode&&!initialImportedWod?'drafts':'library';setCopyMode(false);setEditWodId(null);setEditTarget(null);setSessionDraftId(null);setTab(next)}
 return <div className={officeMode?'wod-hub wk-wod-hub':simpleMode?'wod-hub simple-wod-hub':'wod-hub'}>
  {!simpleMode&&tab==='library'&&<div className="training-heading wod-hub-compact-head"><div><h3>WOD</h3></div>{staff&&!draftWorkspaceEnabled&&<button type="button" className="primary-button" onClick={newDraft}><Plus size={15}/> Opprett WOD</button>}</div>}
  {!simpleMode&&(!draftWorkspaceEnabled||tab!=='builder')&&<div className="hub-tabs" role="tablist" aria-label="WOD">
   <button type="button" role="tab" aria-selected={tab==='library'} className={tab==='library'?'selected':''} onClick={()=>{setTab('library');setCopyMode(false);setEditWodId(null)}}><BookOpen size={16}/> Bibliotek</button>
   {staff&&<button type="button" role="tab" aria-selected={draftWorkspaceEnabled?tab==='drafts':tab==='builder'} className={(draftWorkspaceEnabled?tab==='drafts':tab==='builder')?'selected':''} onClick={()=>{if(draftWorkspaceEnabled)setTab('drafts');else newDraft()}}><WandSparkles size={16}/> {draftWorkspaceEnabled?'WOD-byggar':editWodId?(copyMode?'Kopier WOD':'Rediger WOD'):'Bygg WOD'}</button>}
  </div>}
  {draftWorkspaceEnabled&&tab==='library'&&<button type="button" className="gg-wod-drafts-entry" onClick={()=>setTab('drafts')}><ClipboardList size={22} aria-hidden="true"/><span><strong>WOD-kladdar · {draftWorkspace.rows.length}</strong><small>{draftWorkspace.rows.length?'Hald fram med ein kladd eller bygg ein ny WOD':'Start ein ny WOD'}</small></span><ChevronRight size={19} aria-hidden="true"/></button>}
  {tab==='drafts'&&draftWorkspaceEnabled?<>{simpleMode&&<button type="button" className="secondary-button" onClick={()=>setTab('library')}>Til bibliotek</button>}<WodDraftWorkspace owner={contextOwner} rows={draftWorkspace.rows} error={draftWorkspace.error} onOpen={openDraft} onNew={newDraft} onRefresh={refreshDrafts}/></>:tab==='library'?<WodLibrary contextRef={libraryContext} contextOwner={contextOwner} onOpenWorkout={officeMode?undefined:onOpenWorkout} onPrepareSynchron={!launchAssignmentId&&!launchClassSessionId?onPrepareSynchron:null} directTraining={!officeMode&&!launchAssignmentId&&!launchClassSessionId} onRegisterWod={!officeMode&&!launchAssignmentId&&!launchClassSessionId?onRegisterWod:undefined} doseVariant={doseVariant} key="library" protectedMode={officeMode} onPreview={officeMode?onPreview:undefined} staff={staff} isAdmin={isAdmin} simpleMode={simpleMode} onLaunchWod={(wodId)=>onLaunchWod?.(wodId,launchAssignmentId,launchClassSessionId)} onEditWod={editWod} onCopyWod={copyWod} focusWodId={focusWodId} onFocusConsumed={onFocusConsumed}/>:<WodBuilder projectDraft={officeMode?projectDraft:null} onStage={officeMode?onStage:undefined} officeMode={officeMode} onPreview={officeMode?onPreview:undefined} key={editWodId||(projectDraft?'project':'draft:'+(sessionDraftId??'legacy'))} sessionDraftId={sessionDraftId} editWodId={editWodId} editTarget={editTarget} copyMode={copyMode} initialImport={initialImportedWod} onImportConsumed={onImportConsumed} onSaved={saved} onLaunchWod={!officeMode&&onLaunchWod&&!launchAssignmentId&&!launchClassSessionId?id=>onLaunchWod(id):undefined} onCancel={exitBuilder}/>}
 </div>
}
