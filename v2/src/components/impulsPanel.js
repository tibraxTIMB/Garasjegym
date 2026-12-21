import {goals,gearLabels,garage,profileCatalogue} from '../lib/impulsProfiles.js'
import {generate,describe,rationale,toBuilder,levels,recentKeys} from '../lib/impulswerk.js'

// Native dialog with modal focus containment. Catalogue and log text never enter HTML.
function doseLabel(x,p){
 if(p.timing.format==='Pyramide')return '7 drag'
 if(x.meters)return x.meters+' m'
 if(typeof x.reps==='string')return '21–15–9'
 return x.seconds?x.seconds+' s':x.reps+' ×'
}
function el(tag,content='',cls=''){
 const n=document.createElement(tag)
 n.className=cls
 n.textContent=content
 return n
}
function button(label,fn,cls=''){
 const b=el('button',label,cls)
 b.type='button';b.onclick=fn
 return b
}
function group(label,cls=''){
 const node=el('div','','iw-group '+cls)
 node.setAttribute('role','group');node.setAttribute('aria-label',label)
 return node
}
function check(text,checked,change){
 const label=el('label'),input=el('input')
 input.type='checkbox';input.checked=checked;input.onchange=()=>change(input.checked)
 label.append(input,document.createTextNode(text))
 return label
}
function picker(label,values,selected,change){
 const node=el('label',label),input=el('select')
 for(const [key,value] of Object.entries(values))input.add(new Option(value,key))
 input.value=selected;input.onchange=()=>change(input.value);node.append(input)
 return node
}
export function openImpuls({loadExercises,loadLogs,onUse}){
 const dialog=el('dialog','','iw-dialog')
 dialog.setAttribute('aria-label','HurtigWOD')
 const head=el('header'),body=el('div','','iw-content'),foot=el('footer'),error=el('div','','iw-error')
 error.setAttribute('role','alert')
 const close=button('×',()=>dialog.close(),'iw-close')
 close.setAttribute('aria-label','Lukk HurtigWOD')
 head.append(el('strong','HurtigWOD'),close)
 dialog.append(head,body,error,foot);document.body.append(dialog)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true})
 dialog.showModal()
 let pool=[],result=null,pending=false,withHistory=false,history=null
 const req={goals:['circuit'],minutes:15,level:1,focus:'all',warmup:false,gear:[...garage],exclude:[]}
 const status=el('small','Hentar øvingar …')
 function renderForm(){
  error.textContent='';result=null;body.replaceChildren();foot.replaceChildren()
  const goalRow=group('Treningsmål','iw-goals')
  for(const [k,label] of Object.entries(goals)){
   const b=button(label,()=>{
    req.goals=req.goals.includes(k)?req.goals.filter(x=>x!==k):[...req.goals,k]
    b.setAttribute('aria-pressed',String(req.goals.includes(k)));showShortcuts()
   })
   b.setAttribute('aria-pressed',String(req.goals.includes(k)));goalRow.append(b)
  }
  const timeRow=group('Minutt','iw-times'),number=el('input')
  number.type='number';number.min='5';number.max='60';number.step='1';number.value=String(req.minutes);number.inputMode='numeric'
  number.setAttribute('aria-label','Minutt, 5 til 60')
  function sync(){for(const b of timeRow.children)b.setAttribute('aria-pressed',String(+b.textContent===req.minutes))}
  number.oninput=()=>{req.minutes=Number(number.value);sync()}
  for(const n of [5,10,15,20,30,35,45])timeRow.append(button(n,()=>{number.value=String(n);req.minutes=n;sync()}))
  sync()
  const title=el('div','','iw-line');title.append(el('strong','Tid i minutt'),number)
  const opts=el('details');opts.append(el('summary','Tilpass utstyr og fokus'))
  const fields=el('div','','iw-fields')
  fields.append(picker('Nivå',levels,req.level,v=>req.level=Number(v)),picker('Fokus',{all:'Heile kroppen',upper:'Overkropp',lower:'Bein og sete',core:'Kjerne'},req.focus,v=>req.focus=v))
  const gear=group('Tilgjengeleg utstyr','iw-gear'),tools=el('div','','iw-line')
  function showTools(){
   gear.replaceChildren()
   for(const [k,label] of Object.entries(gearLabels))gear.append(check(label,req.gear.includes(k),v=>req.gear=v?[...req.gear,k]:req.gear.filter(t=>t!==k)))
  }
  for(const [label,items] of [['Garasjen',garage],['Berre kropp',['body']],['Alt',Object.keys(gearLabels)]])tools.append(button(label,()=>{req.gear=[...items];showTools()}))
  showTools()
  const avoid=el('div','','iw-avoid')
  function showAvoid(){
   avoid.replaceChildren(picker('Hopp over',{'':'Vel øving …',...Object.fromEntries(pool.filter(p=>!req.exclude.includes(p.key)).map(p=>[p.key,p.exercise.name]))},'',key=>{if(key){req.exclude.push(key);showAvoid()}}))
   for(const key of req.exclude)avoid.append(button(pool.find(p=>p.key===key)?.exercise.name+' ×',()=>{req.exclude=req.exclude.filter(k=>k!==key);showAvoid()}))
  }
  showAvoid()
  opts.append(fields,check('Ta med oppvarming',req.warmup,v=>req.warmup=v),check('Varier frå siste 7 dagar',withHistory,v=>withHistory=v),el('strong','Utstyr'),tools,gear,avoid)
  const hints=el('div','','iw-line')
  function showShortcuts(){
   hints.replaceChildren()
   const goal=req.goals.length===1&&req.goals[0]
   const choices=goal==='circuit'?[[15,'21–15–9'],[18,'EMOM']]:goal==='endurance'?[[22,'Ropyramide']]:[]
   hints.hidden=!choices.length
   for(const [n,label] of choices)hints.append(button(label+' · '+n+' min',()=>{
    number.value=String(n);req.minutes=n;sync();suggest(null,true)
   }))
  }
  showShortcuts()
  body.append(el('strong','Kva vil du trena?'),goalRow,title,timeRow,hints,opts)
  foot.append(button('Lag forslag',()=>suggest(),'iw-primary'))
  body.scrollTop=0
 }
 function renderResult(){
  body.replaceChildren();foot.replaceChildren()
  const bar=el('div','','iw-line')
  bar.append(el('strong',result.minutes+' min · '+levels[result.level]),button('Endre val',renderForm))
  body.append(bar,el('small',result.tools.map(t=>gearLabels[t]).join(' · ')||'Kroppsvekt'))
  for(const [i,p] of result.parts.entries()){
   const block=el('section')
   const heading=el('div','','iw-line')
   heading.append(el('strong',p.title),el('span',p.timing.format+' · '+p.minutes+' min'))
   block.append(heading,el('small',describe(p)))
   for(const [j,x] of p.items.entries()){
    const row=el('div','','iw-item'),swap=button('Byt',()=>suggest({part:i,item:j}))
    swap.setAttribute('aria-label','Byt '+x.exercise.name)
    const name=el('span',x.exercise.name)
    if(x.alternating)name.append(el('small',x.seconds?'Byt side halvvegs':'Til saman · likt på kvar side'))
    if(p.special)row.style.gridTemplateColumns='76px minmax(0,1fr)'
    row.append(el('b',doseLabel(x,p)),name);if(!p.special)row.append(swap);block.append(row)
   }
   block.append(el('small',p.instruction));body.append(block)
   if(p.transition)body.append(el('small','1 min til byte','iw-break'))
  }
  const why=el('details');why.append(el('summary','Kvifor desse øvingane?'))
  for(const p of result.parts)why.append(el('p',rationale(p)))
  if(withHistory)why.append(el('p',history.length?'Øvingar frå den siste veka fekk lågare prioritet.':'Ingen dokumenterte øvingar i den siste veka.'))
  if(!req.warmup)why.append(el('p','Oppvarming kjem i tillegg.'))
  body.append(why)
  foot.append(button('Nytt forslag',()=>suggest()))
  if(onUse)foot.append(button('Opne i byggjaren',()=>{const payload=toBuilder(result);onUse(payload);dialog.close()},'iw-primary'))
  else foot.append(button('Kopier økt',async()=>{try{await navigator.clipboard.writeText(result.parts.map(p=>p.title+' · '+p.minutes+' min · '+describe(p)+'\n'+p.items.map(x=>doseLabel(x,p)+' '+x.exercise.name+(p.special?'':' '+x.tip)).join('\n')+'\n'+p.instruction+(p.transition?'\n1 min byte':'')).join('\n\n'));error.textContent='Økta er kopiert.'}catch{error.textContent='Kunne ikkje kopiere. Merk teksten manuelt.'}},'iw-primary'))
 }
 async function suggest(swap,shortcut=false){
  if(pending)return
  pending=true;error.textContent=''
  const scroll=body.scrollTop
  try{
   if(withHistory&&!history){
    body.inert=true;foot.inert=true;error.textContent='Hentar øvingar frå treningsloggen …'
    history=recentKeys(await loadLogs())
    if(!dialog.open)return
    error.textContent=''
   }
   const next=generate(pool,{...req,recent:withHistory&&!shortcut?history:[]},Math.random,result,swap)
   if(shortcut&&!next.parts[0].special)throw Error('Sjekk utstyr og utelatne øvingar. Vel heile kroppen utan oppvarming. For 15 og 18 min krevst Scaled eller RX.')
   result=next;renderResult();body.scrollTop=swap?scroll:0
   if(swap)body.querySelectorAll('section')[swap.part].querySelectorAll('.iw-item button')[swap.item].focus({preventScroll:true})
   else foot.firstChild.focus({preventScroll:true})
  }catch(e){error.textContent=withHistory&&!history?'Kunne ikkje hente loggen. Prøv igjen eller slå av historikk.':e.message}
  finally{pending=false;body.inert=false;foot.inert=false}
 }
 async function init(){
  body.replaceChildren(status);foot.replaceChildren();error.textContent=''
  try{
   pool=profileCatalogue(await loadExercises())
   if(!dialog.open)return
   if(!pool.length)throw Error()
   renderForm()
  }catch{error.textContent='Kunne ikkje hente eigna øvingar.';body.replaceChildren();foot.append(button('Prøv igjen',init))}
 }
 init()
 return ()=>{if(dialog.open)dialog.close();dialog.remove()}
}
