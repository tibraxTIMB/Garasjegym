import React from 'react'
import {IonButton} from '@ionic/react'
// Existing app retains selection state, role filtering and callbacks.
function NavigationButton({children,...props}){
  return <IonButton {...props} fill="clear" expand="block"><span className="volt-nav-label">{children}</span></IonButton>
}
function ChoiceButton({children,...props}){
  const selected=props['aria-pressed']===true || props['aria-pressed']==='true'
  return <IonButton {...props} className="volt-choice" fill="outline" expand="block">{children}{selected && <span className="volt-choice-check" aria-hidden="true">✓</span>}</IonButton>
}
// FLOW still owns native input focus, field traversal and numeric validation.
// Preserve pointer-down prevention so tapping a key does not focus another field.
function KeyButton({children,className='',...props}){
  return <IonButton {...props} className={'volt-key '+className} fill="outline" expand="block">{children}</IonButton>
}
export const voltControls=Object.freeze({NavigationButton,ChoiceButton,KeyButton})
