import {samspelTemplateOptions,samspelTemplateChoice} from './samspel.js'
import {isEmomFormat} from './wodEngine.js'

// Offer only existing, format-preserving dedicated runtime templates.
// Legacy quality/recovery shortcuts may deliberately change format in Werkstatt.
export function studioTemplates(format,participation){
 if(participation==='individual')return []
 return samspelTemplateOptions(format).filter(([id])=>{
  if(participation==='team'&&['paired_emom','double_emom','strength','quality'].includes(id))return false
  const choice=samspelTemplateChoice(id,{format})
  return choice?.format===format
 })
}
export function studioTemplateSelection(id,format,participation,{interval=60,duration=600,count=2}={}){
 if(!studioTemplates(format,participation).some(([key])=>key===id))return null
 const choice=samspelTemplateChoice(id,{format,interval,duration})
 if(!choice)return null
 const n=participation==='team'?Math.max(3,Math.min(8,Math.floor(Number(count)||3))):2
 return {...choice,config:{...choice.config,participant_count:n,...(id==='chipper'?{team_totals_only:true}:{})},participation:n===2?'partner':'team',participantCount:n}
}
