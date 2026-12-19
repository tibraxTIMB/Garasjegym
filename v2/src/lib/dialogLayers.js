// Opening order is independent of React tree order (including body portals).
const dialogSelector='dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]'
const coverSelector='[class*="backdrop"],.infotainment-demo-overlay,.wod-library-portal,.gg-class-board'
const selector=coverSelector+','+dialogSelector
const stack=[]
const visible=node=>node.isConnected&&!node.hidden&&node.getClientRects().length>0&&getComputedStyle(node).visibility!=='hidden'

export function choiceHost(trigger){
 // Outside a native modal the whole document is inert, regardless of z-index.
 return trigger?.closest?.('dialog[open]')||document.fullscreenElement||document.body
}

export function topDialog(dialogs){
 const candidates=new Set(dialogs)
 for(let i=stack.length-1;i>=0;i--){
  const node=stack[i]
  if(!visible(node))continue
  if(candidates.has(node))return node
  if(node.matches(coverSelector)){
   const own=dialogs.filter(d=>node.contains(d)).at(-1)
   return own||node
  }
 }
 return dialogs.at(-1)
}

export function installDialogLayers(){
 const saved=new Map()
 let layer=0
 function remove(node){
  const old=saved.get(node)
  if(old){
   if(old.promoted){
    if(node.matches(':popover-open'))node.hidePopover()
    node.removeAttribute('popover')
    node.removeAttribute('data-gg-floating')
   }
   if(old.value)node.style.setProperty('z-index',old.value,old.priority)
   else node.style.removeProperty('z-index')
   saved.delete(node)
  }
  stack.splice(stack.indexOf(node),1)
 }
 function register(node){
  if(stack.includes(node)||!node.matches(selector)||!visible(node))return
  const cover=node.matches(coverSelector)&&getComputedStyle(node).position==='fixed'
  if(!cover&&!node.matches(dialogSelector))return
  stack.push(node)
  if(!cover)return
  const old={value:node.style.getPropertyValue('z-index'),priority:node.style.getPropertyPriority('z-index')}
  saved.set(node,old)
  // Stable fallback for WebViews without the top layer API.
  if(saved.size===1)layer=0
  if(saved.size===1&&!node.closest('dialog[open]'))return
  node.style.setProperty('z-index',String(2147400000+(++layer)),'important')
  if(!node.showPopover||node.hasAttribute('popover')||node.matches('.gg-class-board'))return
  // Only lift the outer cover. Do not reparent React nodes or change form ownership.
  node.setAttribute('data-gg-floating','')
  node.setAttribute('popover','manual')
  try{node.showPopover();old.promoted=node.matches(':popover-open')}catch{/* older WebView */}
  if(!old.promoted){node.removeAttribute('popover');node.removeAttribute('data-gg-floating')}
 }
 function scan(root){
  if(root.nodeType!==1)return
  if(root.matches(selector))register(root)
  root.querySelectorAll(selector).forEach(register)
 }
 const observer=new MutationObserver(records=>{
  for(const node of [...stack])if(!node.isConnected||node.hidden||!node.matches(selector)||node.closest("[hidden]"))remove(node)
  for(const record of records){
   if(record.type==='attributes')scan(record.target)
   else record.addedNodes.forEach(scan)
  }
 })
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']})
 scan(document.body)
 function escape(event){
  if(event.key!=='Escape'||event.isComposing||!stack.length)return
  const top=topDialog([...document.querySelectorAll(dialogSelector)].filter(visible))
  const close=top?.querySelector('.gg-select-close')
  if(close&&top.matches('.gg-select-sheet')){
   event.preventDefault()
   event.stopImmediatePropagation()
   if(!event.repeat)close.click()
  }
 }
 window.addEventListener('keydown',escape,true)
 return ()=>{
  observer.disconnect()
  window.removeEventListener('keydown',escape,true)
  ;[...stack].reverse().forEach(remove)
 }
}
