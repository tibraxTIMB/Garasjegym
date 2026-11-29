import {createContext,useContext} from 'react'
// Optional renderer injection; classic keeps native controls.
export const UiEngineContext=createContext(null)
export const useUiEngine=()=>useContext(UiEngineContext)
