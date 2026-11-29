import React from 'react'
import {IonButton} from '@ionic/react'
// Existing app retains selection state, role filtering and callbacks.
function NavigationButton({children,...props}){
  return <IonButton {...props} fill="clear" expand="block"><span className="volt-nav-label">{children}</span></IonButton>
}
function ChoiceButton({children,...props}){
  return <IonButton {...props} className="volt-choice" fill="outline" expand="block">{children}</IonButton>
}
export const voltControls=Object.freeze({NavigationButton,ChoiceButton})
