import {useLayoutEffect} from 'react'

// Chromium can report rectangles for descendants hidden by a closed disclosure.
function insideClosedDetails(node,dialog){
  for(let details=node.closest('details:not([open])');details&&dialog.contains(details);details=details.parentElement?.closest('details:not([open])')){
    if(details===node)continue
    const summary=Array.from(details.children).find(child=>child.tagName==='SUMMARY')
    if(!summary?.contains(node))return true
  }
  return false
}

export function useModalKeyboardFocus(open,dialogRef,titleRef,fallbackRootRef){
 useLayoutEffect(()=>{
    if(!open||!dialogRef.current)return
    const dialog=dialogRef.current
    const opener=document.activeElement
    const setFocus=node=>node?.focus({preventScroll:true})
    const visible=node=>node?.getClientRects().length>0&&getComputedStyle(node).visibility==='visible'
    setFocus(titleRef.current)
    const onTab=event=>{
      if(event.key!=='Tab'||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey)return
      const active=document.activeElement
      // A separate confirmation dialog owns its own keyboard focus.
      const front=active?.closest('[aria-modal="true"]')
      if(front&&front!==dialog&&!dialog.contains(front))return
      const controls=Array.from(dialog.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]'))
        .filter(node=>node.tabIndex>=0&&!node.matches(':disabled')&&!node.closest('[inert]')&&!insideClosedDetails(node,dialog)&&visible(node))
      const first=controls[0],last=controls.at(-1)
      if(!first||!dialog.contains(active)||active===titleRef.current
        ||(event.shiftKey&&active===first)||(!event.shiftKey&&active===last)){
        event.preventDefault()
        setFocus((event.shiftKey?last:first)||titleRef.current)
      }
    }
    document.addEventListener('keydown',onTab)
    return ()=>{
      document.removeEventListener('keydown',onTab)
      // The close may replace the entire workout view, so wait for its new heading.
      requestAnimationFrame(()=>{
        const root=fallbackRootRef?.current
        if((dialogRef.current&&visible(dialogRef.current))||document.activeElement!==document.body)return
        if(opener instanceof HTMLElement&&opener.isConnected&&opener!==document.body&&visible(opener)&&!opener.matches(':disabled')){
          setFocus(opener)
          return
        }
        const next=root&&Array.from(root.querySelectorAll('h2,h3')).find(visible)
        if(next){next.tabIndex=-1;setFocus(next)}
      })
    }
  },[open,dialogRef,titleRef,fallbackRootRef])
}
