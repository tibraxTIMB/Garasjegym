import {useEffect,useMemo,useState,useRef} from 'react'
import {CheckCircle2,ChevronDown,ImagePlus,LoaderCircle,MessageCircle,PenLine,Send,Trash2} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {isStaff} from '../lib/auth.js'
import GarageOwnerBadge from './GarageOwnerBadge.jsx'
import './community-formwerk.css'

export default function Community({profile}){
 const staff=isStaff(profile)
 const publishing=useRef(false)
 const composer=useRef(null),composerPanel=useRef(null),fileInput=useRef(null)
 const [posts,setPosts]=useState([]),[comments,setComments]=useState([])
 const [body,setBody]=useState(''),[topic,setTopic]=useState('Treningsprat'),[drafts,setDrafts]=useState({}),[imageData,setImageData]=useState('')
 const commentsByPost=useMemo(()=>{const groups=new Map();for(const row of comments){const list=groups.get(row.post_id)||[];list.push(row);groups.set(row.post_id,list)}return groups},[comments])
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(silent=false){
  if(!silent)setLoading(true);setError('')
  const [p,c]=await Promise.all([
   supabase.from('social_posts').select('id,author_id,author_name,author_role,body,topic,kind,reactions,image_data,created_at').order('created_at',{ascending:false}).limit(60),
   supabase.from('social_comments').select('id,post_id,author_id,author_name,body,created_at').order('created_at',{ascending:true}).limit(200)
  ])
  if(p.error)setError(p.error.message);else setPosts(p.data||[])
  if(c.error)setError(c.error.message);else setComments(c.data||[])
  setLoading(false)
 }
 useEffect(()=>{load();const refresh=setInterval(()=>load(true),30000);return()=>clearInterval(refresh)},[])
 async function chooseImage(event){
  const file=event.target.files?.[0]
  if(!file)return
  event.target.value=''
  setError('')
  if(!file.type.startsWith('image/')){setError('Vel ei bildefil.');return}
  if(file.size>8*1024*1024){setError('Biletet er for stort. Vel ei fil under 8 MB.');return}
  try{
   const dataUrl=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(new Error('Kunne ikkje lesa biletet.'))
    reader.readAsDataURL(file)
   })
   const image=await new Promise((resolve,reject)=>{
    const element=new Image()
    element.onload=()=>resolve(element)
    element.onerror=()=>reject(new Error('Biletet kunne ikkje opnast.'))
    element.src=dataUrl
   })
   const scale=Math.min(1,900/Math.max(image.width,image.height))
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(image.width*scale))
   canvas.height=Math.max(1,Math.round(image.height*scale))
   const context=canvas.getContext('2d')
   if(!context)throw new Error('Nettlesaren kan ikkje handsama biletet.')
   context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height)
   context.drawImage(image,0,0,canvas.width,canvas.height)
   const compressed=canvas.toDataURL('image/jpeg',0.66)
   if(compressed.length>450000)throw new Error('Biletet er for stort etter komprimering. Prøv eit mindre bilete.')
   setImageData(compressed)
  }catch(err){setError(err.message||'Kunne ikkje klargjera biletet.')}
 }
 function chooseTemplate(kind){
  if(publishing.current||body.trim()||imageData)return
  const templates={partner:['Sosialt','Nokon som vil trena saman?\nTid: \nØkt: '],invite:['Sosialt','Eg planlegg ei økt i garasjen.\nTid: \nOpplegg: '],achievement:['Resultat','Ein liten treningssiger: ']}
  const template=templates[kind]
  if(!template)return
  setTopic(template[0]);setBody(template[1]);composer.current?.focus()
 }
 async function publish(e){
  e.preventDefault();if(!body.trim()||publishing.current)return
  publishing.current=true;setBusy('post');setError('');setNotice('')
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser()
   if(userError||!user||user.id!==profile.id)throw Error('Logg inn på nytt før publisering.')
   const {error:e}=await supabase.from('social_posts').insert({author_id:user.id,author_name:profile.display_name||'Medlem',author_role:profile.role||'member',body:body.trim(),topic,kind:'post',image_data:imageData||null})
   if(e)throw e
   setBody('');setImageData('');setNotice('Innlegget er publisert.');if(composerPanel.current){composerPanel.current.open=false;composerPanel.current.querySelector('summary')?.focus()}await load(true)
  }catch(e){setError(e.message||'Kunne ikkje publisera.')}
  finally{publishing.current=false;setBusy('')}
 }
 const reactionOptions=[
  {key:'like',label:'Likar',emoji:'👍'},
  {key:'fire',label:'Sterkt',emoji:'🔥'},
  {key:'muscle',label:'Sterk',emoji:'💪'},
  {key:'heart',label:'Hjarte',emoji:'❤️'},
 ]
 async function toggleReaction(post,key){
  setBusy('reaction-'+post.id+'-'+key);setError('')
  try{
   const {data,error:e}=await supabase.rpc('toggle_social_reaction',{p_post_id:post.id,p_reaction:key})
   if(e)throw e
   setPosts(v=>v.map(row=>row.id===post.id?{...row,reactions:data||{}}:row))
  }catch(e){
   const message=e.message||'Kunne ikkje lagra reaksjonen.'
   setError(message.includes('toggle_social_reaction')?'Reaksjonar krev migrering 009 (social_reactions). '+message:message)
  }finally{setBusy('')}
 }
 async function removePost(post){
  if(!window.confirm('Sletta dette innlegget og alle kommentarane?'))return
  setBusy('delete-'+post.id);setError('');setNotice('')
  try{
   const {error:e}=await supabase.from('social_posts').delete().eq('id',post.id)
   if(e)throw e
   setPosts(v=>v.filter(row=>row.id!==post.id))
   setComments(v=>v.filter(row=>row.post_id!==post.id))
   setNotice('Innlegget er sletta.')
  }catch(e){setError(e.message||'Kunne ikkje sletta innlegget.')}
  finally{setBusy('')}
 }
 async function removeComment(commentRow){
  if(!window.confirm('Sletta kommentaren?'))return
  setBusy('comment-delete-'+commentRow.id);setError('')
  try{
   const {error:e}=await supabase.from('social_comments').delete().eq('id',commentRow.id)
   if(e)throw e
   setComments(v=>v.filter(row=>row.id!==commentRow.id))
  }catch(e){setError(e.message||'Kunne ikkje sletta kommentaren.')}
  finally{setBusy('')}
 }
 async function comment(post){
  const text=(drafts[post.id]||'').trim();if(!text)return
  setBusy(post.id);setError('')
  try{
   const {data:{user}}=await supabase.auth.getUser()
   const {error:e}=await supabase.from('social_comments').insert({post_id:post.id,author_id:user.id,author_name:profile.display_name||user.email,body:text})
   if(e)throw e
   setDrafts(v=>({...v,[post.id]:''}));await load(true)
  }catch(e){setError(e.message||'Kunne ikkje leggja til kommentar.')}
  finally{setBusy('')}
 }
 if(loading)return <div className="training-state"><LoaderCircle className="spin" size={20}/> Hentar fellesskapet …</div>
 return <div className="community-module community-formwerk">
  <header className="training-heading community-formwerk-heading">
   <div><div className="section-kicker">GARASJEGYM · FELLESSKAP</div><h3>Garasjeprat</h3></div>
   <span className="count-pill">{posts.length} innlegg</span>
  </header>
  {error&&<div className="auth-error" role="alert">{error}</div>}
  {notice&&<div className="auth-message" role="status"><CheckCircle2 size={15} aria-hidden="true"/>{notice}</div>}
  <details ref={composerPanel} className="community-formwerk-compose">
   <summary><PenLine size={18} aria-hidden="true"/><strong>Nytt innlegg</strong><ChevronDown size={17} className="community-formwerk-caret" aria-hidden="true"/></summary>
   <form className="community-compose" onSubmit={publish}>
    <label>Innlegg<textarea ref={composer} value={body} onChange={e=>setBody(e.target.value)} rows="2" maxLength="3000" placeholder="Del noko med gjengen …" required/></label>
    <div className="community-formwerk-templates" aria-label="Utkast">
     <button type="button" disabled={!!body.trim()||!!imageData||busy==='post'} onClick={()=>chooseTemplate('partner')}>Finn treningspartnar</button>
     <button type="button" disabled={!!body.trim()||!!imageData||busy==='post'} onClick={()=>chooseTemplate('invite')}>Inviter til trening</button>
     <button type="button" disabled={!!body.trim()||!!imageData||busy==='post'} onClick={()=>chooseTemplate('achievement')}>Del ein siger</button>
    </div>
    <small>Malane lagar eit utkast, ikkje ei booking. Innlegget blir synleg når du publiserer.</small>
    <div className="community-compose-foot">
     <select aria-label="Emne" value={topic} onChange={e=>setTopic(e.target.value)}><option>Treningsprat</option><option>Resultat</option><option>Spørsmål</option><option>Sosialt</option></select>
     <input ref={fileInput} type="file" accept="image/*" onChange={chooseImage} hidden aria-label="Vel bilete"/>
     <button type="button" className="secondary-button community-formwerk-file" onClick={()=>fileInput.current?.click()}><ImagePlus size={17} aria-hidden="true"/> Legg ved bilete</button>
     <button type="submit" className="primary-button" disabled={busy==='post'||!body.trim()}><Send size={15} aria-hidden="true"/>{busy==='post'?'Publiserer …':'Publiser innlegg'}</button>
    </div>
    {imageData&&<div className="community-image-preview"><img src={imageData} alt="Førehandsvising av vedlagt bilete"/><button type="button" className="secondary-button" onClick={()=>setImageData('')}>Fjern bilete</button></div>}
   </form>
  </details>
  {posts.length?posts.map(post=>{
   const replies=commentsByPost.get(post.id)||[]
   return <article className="community-post" key={post.id}>
    <header className="community-post-head">
     <div className="avatar-mark" aria-hidden="true">{(post.author_name||'?').slice(0,1).toUpperCase()}</div>
     <div className="community-author-identity"><div className="community-author-line"><strong>{post.author_name}</strong><GarageOwnerBadge userId={post.author_id}/></div><small>{post.topic} · {new Date(post.created_at).toLocaleString('nn-NO')}</small></div>
     {(post.author_id===profile.id||staff)&&<button type="button" className="icon-button" aria-label="Slett innlegg" title="Slett innlegg" disabled={busy==='delete-'+post.id} onClick={()=>removePost(post)}><Trash2 size={15}/></button>}
    </header>
    <p>{post.body}</p>
    {post.image_data&&<img className="community-post-image" src={post.image_data} alt="Bilete ved innlegget"/>}
    <div className="community-reactions" aria-label="Reaksjonar">{reactionOptions.map(({key,label,emoji})=>{
     const users=Array.isArray(post.reactions?.[key])?post.reactions[key]:[]
     const selected=users.includes(profile.id)
     return <button type="button" key={key} className={selected?'secondary-button active':'secondary-button'} disabled={busy==='reaction-'+post.id+'-'+key} onClick={()=>toggleReaction(post,key)} aria-pressed={selected} aria-label={label+(users.length?' · '+users.length:'')} title={label}><span aria-hidden="true">{emoji}</span>{users.length||null}</button>
    })}</div>
    <details className="community-comments">
     <summary className="community-comment-title"><MessageCircle size={16} aria-hidden="true"/>{replies.length?replies.length+(replies.length===1?' kommentar':' kommentarar'):'Skriv kommentar'}<ChevronDown size={16} className="community-formwerk-caret" aria-hidden="true"/></summary>
     {replies.map(c=><div className="community-comment" key={c.id}>
      <div className="community-comment-author"><strong>{c.author_name}</strong><GarageOwnerBadge userId={c.author_id}/></div><span>{c.body}</span>
      {(c.author_id===profile.id||staff)&&<button type="button" className="icon-button" aria-label="Slett kommentar" title="Slett kommentar" disabled={busy==='comment-delete-'+c.id} onClick={()=>removeComment(c)}><Trash2 size={13}/></button>}
     </div>)}
     <form className="community-reply" onSubmit={e=>{e.preventDefault();comment(post)}}><input value={drafts[post.id]||''} onChange={e=>setDrafts(v=>({...v,[post.id]:e.target.value}))} aria-label="Kommentar" placeholder="Skriv ein kommentar …"/><button type="submit" className="secondary-button" disabled={busy===post.id||!drafts[post.id]?.trim()}>Send</button></form>
    </details>
   </article>
  }):!error&&<div className="empty-state community-formwerk-empty"><strong>Ingen innlegg enno</strong><p>Skriv det første innlegget når du vil starta samtalen.</p></div>}
 </div>
}
