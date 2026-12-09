import {supabase as fixture} from '../../src/videoDemoSupabase.js'
export const moves=['Power Clean','Hang Clean','Jerk'].map((name,i)=>({id:'00000000-0000-4000-8000-00000000010'+i,name,category:'Strength',equipment:'Vektstong',is_active:true}))
const query=rows=>{let result=rows;const q={select(){return q},eq(key,value){result=result.filter(row=>row[key]===value);return q},in(){return q},is(){return q},order(){return q},limit(){return q},gte(){return q},lte(){return q},maybeSingle(){return Promise.resolve({data:result[0]||null,error:null})},single(){return q.maybeSingle()},then(resolve){return Promise.resolve({data:result,error:null}).then(resolve)}};return q}
export const supabase={...fixture,from(table){
 if(table==='exercises')return query(moves)
 if(table==='wods'){
  const q=query(window.syntheticWod?[window.syntheticWod]:[])
  q.insert=payload=>{window.syntheticWod=structuredClone({...payload,id:'synthetic-wod',is_archived:false});return query([window.syntheticWod])}
  return q
 }
 return fixture.from(table)
},rpc:async(name,args)=>{
 if(name==='save_workout_with_pt_links'){window.syntheticLogs??=[];window.syntheticLogs.push(args.p_workout);return {data:'synthetic-log',error:null}}
 return fixture.rpc(name,args)
}}
