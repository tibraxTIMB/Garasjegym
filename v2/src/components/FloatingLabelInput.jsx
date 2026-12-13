import {isValidElement,useId} from 'react'
import './floating-label-input.css'

// Shared visual contract. Caller retains value, validation and domain semantics.
export default function FloatingLabelInput({label,accessibleLabel=label,id:providedId,className='',multiline=false,inputClassName='',hint,inputRef,placeholderText=' ',...props}){
 const generatedId=useId(),id=providedId||generatedId
 const Control=multiline?'textarea':'input'
 return <div className={'gg-floating-label-field '+className}><label htmlFor={id} className="gg-floating-label">{label}</label><Control {...props} ref={inputRef} id={id} aria-label={accessibleLabel} title={hint||props.title} className={'gg-floating-label-control '+inputClassName} placeholder={placeholderText}/></div>
}

/** Migrate existing labelled forms without changing handlers, required, limits or control types. */
export function FloatingFormField({label,children,className=''}){
 const element=isValidElement(children)?children:null
 const type=element?.props?.type||'text'
 if(element&&(element.type==='textarea'||element.type==='input'&&['text','number','email','tel','url','password','search'].includes(type))){
  const {placeholder,className:inputClassName,'aria-label':accessibleLabel,...props}=element.props
  return <div className={className}><FloatingLabelInput {...props} label={label} accessibleLabel={accessibleLabel||label} hint={placeholder} inputClassName={inputClassName} multiline={element.type==='textarea'}/></div>
 }
 return <div className={className}><span>{label}</span>{children}</div>
}
