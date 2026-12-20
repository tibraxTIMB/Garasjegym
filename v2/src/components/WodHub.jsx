import ImpulsButton from './ImpulsButton.jsx'
import {useEffect,useRef,useState} from 'react'
import {BookOpen,Plus,ClipboardList} from 'lucide-react'
import WodDraftWorkspace,{readDraftWorkspace} from './WodDraftWorkspace.jsx'
import WodBuilder from './WodBuilder.jsx'
import WodLibrary from './WodLibrary.jsx'
import {resolveWodHubTab} from '../lib/wodSessionDraft.js'
import './wod-compact.css'

export default function WodHub({doseVariant='common',onLaunchWod,onRegisterWod,onOpenWorkout,staff,isAdmin=false,focusWodId=null,onFocusConsumed,simpleMode=false,launchAssignmentId=null,launchClassSessionId=null,initialImportedWod=null,onImportConsumed,initialBuilder=false,onBuilderConsumed,initialDrafts=false,onDraftsConsumed,initialEditRequest=null,onEditRequestConsumed,officeMode=false,onPreview,onStage,projectDraft=null,onProjectExit,onPrepareSynchron,contextRef,contextOwner=''}){
 const [impuls,setImpuls]=useState(null)
 const ownContext=useRef(null),libraryContext=contextRef||ownContext
 const draftWorkspaceEnabled=!!staff&&!officeMode&&!launchAssignmentId&&!launchClassSessionId&&!!contextOwner
 const [requestedTab,setTab]=useState((initialImportedWod&&isAdmin)||((initialBuilder||initialEditRequest||projectDraft)&&staff)?'builder':initialDrafts?'drafts':'library')
 const tab=resolveWodHubTab(requestedTab,{staff,draftWorkspaceEnabled})
 useEffect(()=>{if(requestedTab!==tab)setTab(tab)},[requestedTab,tab])
 const [sessionDraftId,setSessionDraftId]=useState(()=>initialBuilder&&draftWorkspaceEnabled?crypto.randomUUID():null)
 useEffect(()=>{if(initialBuilder&&staff){if(draftWorkspaceEnabled)setSessionDraftId(id=>id||crypto.randomUUID());setTab('builder');onBuilderConsumed?.()}},[initialBuilder,staff,draftWorkspaceEnabled])
 useEffect(()=>{if(initialDrafts){setTab(resolveWodHubTab('drafts',{staff,draftWorkspaceEnabled}));onDraftsConsumed?.()}},[initialDrafts,staff,draftWorkspaceEnabled])
 const [,setDraftRevision]=useState(0)
 const refreshDrafts=()=>setDraftRevision(n=>n+1)
 const draftWorkspace=draftWorkspaceEnabled&&tab!=='builder'?readDraftWorkspace(contextOwner):{rows:[],error:''}
 const [editTarget,setEditTarget]=useState(null)
 const [editWodId,setEditWodId]=useState(initialEditRequest?.id||null),[copyMode,setCopyMode]=useState(!!initialEditRequest?.copy)
 useEffect(()=>{if(initialEditRequest?.id&&staff){setEditTarget(null);setEditWodId(initialEditRequest.id);setCopyMode(!!initialEditRequest.copy);setTab('builder');onEditRequestConsumed?.()}},[initialEditRequest,staff])
 function editWod(id,target=null){if(libraryContext.current?.owner===contextOwner)libraryContext.current={...libraryContext.current,expanded:id};setEditTarget(target);setCopyMode(false);setEditWodId(id);setTab('builder')}
 function copyWod(id){if(libraryContext.current?.owner===contextOwner)libraryContext.current={...libraryContext.current,expanded:id};setEditTarget(null);setCopyMode(true);setEditWodId(id);setTab('builder')}
 if(officeMode&&projectDraft)return <WodBuilder officeMode projectDraft={projectDraft} onStage={onStage} onPreview={onPreview} onCancel={onProjectExit}/>;
 function saved(){setImpuls(null);setCopyMode(false);setEditWodId(null);setEditTarget(null);setSessionDraftId(null);setTab('library')}
 function openDraft(id){setEditTarget(null);setEditWodId(null);setCopyMode(false);setSessionDraftId(id);setTab('builder')}
 function newDraft(){openDraft(draftWorkspaceEnabled?crypto.randomUUID():null)}
 function exitBuilder(){setImpuls(null);const next=draftWorkspaceEnabled&&!editWodId&&!copyMode&&!initialImportedWod?'drafts':'library';setCopyMode(false);setEditWodId(null);setEditTarget(null);setSessionDraftId(null);setTab(next)}
 return <div className={officeMode?'wod-hub wk-wod-hub':simpleMode?'wod-hub simple-wod-hub':'wod-hub'}>
  {tab==='drafts'&&draftWorkspaceEnabled?<><button type="button" className="secondary-button" onClick={()=>setTab('library')}><BookOpen size={16}/> Til WOD-biblioteket</button><WodDraftWorkspace owner={contextOwner} rows={draftWorkspace.rows} error={draftWorkspace.error} onOpen={openDraft} onNew={newDraft} onRefresh={refreshDrafts}/></>:tab==='library'?<WodLibrary headerActions={<div className="wod-hub-compact-head gg-wod-header-actions">{!officeMode&&!launchAssignmentId&&!launchClassSessionId&&<ImpulsButton key={contextOwner} onUse={staff?payload=>{setImpuls(payload);newDraft()}:undefined}/>}{draftWorkspaceEnabled&&<button type="button" className="secondary-button gg-wod-drafts-entry" onClick={()=>setTab('drafts')} aria-label={'Kladdar · '+draftWorkspace.rows.length}><ClipboardList size={16}/> Kladdar <b>{draftWorkspace.rows.length}</b></button>}{staff&&<button type="button" className="primary-button" onClick={newDraft}><Plus size={15}/> Ny WOD</button>}</div>} contextRef={libraryContext} contextOwner={contextOwner} onOpenWorkout={officeMode?undefined:onOpenWorkout} onPrepareSynchron={!launchAssignmentId&&!launchClassSessionId?onPrepareSynchron:null} directTraining={!officeMode&&!launchAssignmentId&&!launchClassSessionId} onRegisterWod={!officeMode&&!launchAssignmentId&&!launchClassSessionId?onRegisterWod:undefined} doseVariant={doseVariant} key="library" protectedMode={officeMode} onPreview={officeMode?onPreview:undefined} staff={staff} isAdmin={isAdmin} simpleMode={simpleMode} onLaunchWod={(wodId)=>onLaunchWod?.(wodId,launchAssignmentId,launchClassSessionId)} onEditWod={editWod} onCopyWod={copyWod} focusWodId={focusWodId} onFocusConsumed={onFocusConsumed}/>:<WodBuilder projectDraft={officeMode?projectDraft:null} onStage={officeMode?onStage:undefined} officeMode={officeMode} onPreview={officeMode?onPreview:undefined} key={editWodId||(projectDraft?'project':'draft:'+(sessionDraftId??'legacy'))} sessionDraftId={sessionDraftId} editWodId={editWodId} editTarget={editTarget} copyMode={copyMode} initialImport={impuls||initialImportedWod} onImportConsumed={impuls?()=>setImpuls(null):onImportConsumed} onSaved={saved} onLaunchWod={!officeMode&&onLaunchWod&&!launchAssignmentId&&!launchClassSessionId?id=>onLaunchWod(id):undefined} onCancel={exitBuilder}/>}
 </div>
}
