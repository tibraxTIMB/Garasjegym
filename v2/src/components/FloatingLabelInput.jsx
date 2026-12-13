import {useId} from 'react'
import './floating-label-input.css'

// Shared visual contract. Caller retains value, validation and domain semantics.
export default function FloatingLabelInput({label,accessibleLabel=label,id:providedId,className='',multiline=false,inputClassName='',...props}){
 const generatedId=useId(),id=providedId||generatedId
 const Control=multiline?'textarea':'input'
 return <div className={'gg-floating-label-field '+className}><label htmlFor={id} className="gg-floating-label">{label}</label><Control {...props} id={id} aria-label={accessibleLabel} className={'gg-floating-label-control '+inputClassName} placeholder=" "/></div>
}
