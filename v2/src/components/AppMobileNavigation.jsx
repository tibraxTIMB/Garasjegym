import {useEffect,useRef} from 'react'
import { Settings2, UsersRound, History } from 'lucide-react'

// Five member destinations, six staff destinations. Log opens recorded sessions directly.
const CUSTOMER_IDS = ['oversikt', 'trening', 'timeplan', 'mi-historikk']
const STAFF_IDS = ['oversikt', 'trening', 'wod', 'timeplan', 'mi-historikk']

// The bottom bar or sidebar owns these hardware shortcuts when its
// matching home action is omitted. Class booking is separate from Calendar.
export function homeCommand(id,studio){
  if(id==='mi-historikk')return 'history'
  if(id==='wod')return 'library'
  if(id==='pt-studio'&&studio)return 'studio'
}

function labelFor(id) {
  if (id === 'oversikt') return 'Heim'
  if (id === 'trening') return 'Tren'
  if (id === 'timeplan') return 'Kalender'
  if (id === 'mi-historikk') return 'Logg'
  if (id === 'pt-studio') return 'PT'
  if (id === 'admin') return 'Drift'
  return 'WOD'
}

export default function AppMobileNavigation({ items = [], active, staff = false, coach = false, admin = false, onNavigate,onQuickMenu,studio=false }) {
  const press=useRef(null),long=useRef(false),start=useRef(null)
  const cancel=()=>{clearTimeout(press.current);press.current=null;start.current=null}
  useEffect(()=>()=>clearTimeout(press.current),[])
  const primary = (staff ? STAFF_IDS : CUSTOMER_IDS).map(id => items.find(item => item.id === (id==='mi-historikk'?'mi-side':id))).filter(Boolean).map(item=>item.id==='mi-side'?{...item,id:'mi-historikk'}:item)
  const destination = staff ? 'admin' : 'pt-studio'
  const baseDestination = items.find(item => item.id === destination)
  const last = baseDestination ? {
    ...baseDestination,
    label: staff ? 'Drift' : (coach ? 'PT Studio' : 'PT'),
    icon: staff ? Settings2 : UsersRound,
  } : null
  const destinations = last ? [...primary, last] : primary

  return (
    <nav className="app-mobile-nav" data-gg-kachel-nav style={{"--gg-nav-count":Math.max(1,destinations.length)}} aria-label="Hovudnavigasjon">
      {destinations.map(item => {
        const Icon = item.id==='mi-historikk'?History:item.icon
        const selected = active === item.id || (!staff&&item.id==='trening'&&active==='wod') || (item.id==='pt-studio'&&active==='mi-trening') || (staff&&item.id==='admin'&&active==='pt-studio') || (item.id === 'mi-historikk' && ['mi-side', 'mi-historikk', 'mi-veka', 'mi-utvikling', 'pr-senter', 'mi-progresjon'].includes(active))
        const title = item.id === 'admin' ? item.label : item.id === 'pt-studio' ? item.label : labelFor(item.id)
        // Native navigation keeps labels, keyboard focus and aria-current consistent.
        return (
          <button
            key={item.id}
            type="button"
            className={'app-mobile-nav-item' + (item.id === 'trening' ? ' app-mobile-nav-item--start' : '') + (selected ? ' is-active' : '')}
            data-gg-destination={item.id}
            data-gg-command={active==='oversikt'?homeCommand(item.id,studio):undefined}
            title={item.id==='wod'?'WOD-bibliotek':undefined}
            aria-label={title}
            aria-current={selected ? 'page' : undefined}
            onPointerDown={item.id==='oversikt'&&onQuickMenu?e=>{if(e.button!==0)return;cancel();long.current=false;start.current=[e.clientX,e.clientY];press.current=setTimeout(()=>{long.current=true;onQuickMenu()},550)}:undefined}
            onPointerMove={item.id==='oversikt'?e=>{if(start.current&&Math.hypot(e.clientX-start.current[0],e.clientY-start.current[1])>12)cancel()}:undefined}
            onPointerUp={cancel}
            onPointerCancel={()=>{cancel();long.current=false}}
            onPointerLeave={cancel}
            onContextMenu={item.id==='oversikt'&&onQuickMenu?e=>e.preventDefault():undefined}
            onClick={() => {if(item.id==='oversikt'&&long.current){long.current=false;return}onNavigate?.(item.id)}}
          >
            <Icon size={item.id==='trening'?22:19} strokeWidth={selected ? 2.4 : 1.9} aria-hidden="true" />
            <span>{title}</span>
          </button>
        )
      })}
    </nav>
  )
}
