import {useId} from 'react'

// One insignia, including the title ribbon. The label on its parent exposes
// the level, earned stars and session count to assistive technology.
export default function RankCrest({rank}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'')
 const paint=key=>'url(#'+uid+'-'+key+')'
 const metal=paint('metal'),edge=paint('edge'),ink=paint('ink')
 const title=rank.title.toLocaleUpperCase('nn-NO')
 const size=Math.min(21,Math.floor(350/title.length))
 const digits=String(rank.level).length
 return <svg className="gg-rank-medal" viewBox="0 0 240 126" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={uid+'-metal'} x2=".12" y2="1">
    <stop stopColor="#ffefb0"/><stop offset=".23" stopColor="#ffcc70"/>
    <stop offset=".45" stopColor="#b36619"/><stop offset=".57" stopColor="#ffe8a1"/>
    <stop offset=".8" stopColor="#e9a23d"/><stop offset="1" stopColor="#794117"/>
   </linearGradient>
   <linearGradient id={uid+'-edge'}>
    <stop stopColor="#995320"/><stop offset=".2" stopColor="#f5b949"/><stop offset=".5" stopColor="#fff3bd"/>
    <stop offset=".8" stopColor="#eda13c"/><stop offset="1" stopColor="#8f4f15"/>
   </linearGradient>
   <linearGradient id={uid+'-ink'} x2=".12" y2="1">
    <stop stopColor={rank.gold?'#a85315':'#394962'}/><stop offset=".56" stopColor={rank.gold?'#65230e':'#192436'}/>
    <stop offset="1" stopColor="#070c16"/>
   </linearGradient>
   <path id={uid+'-star'} d="M0-11 3-3.6 11-3.1 5 2 6.8 10 0 5.6-6.8 10-5 2-11-3.1-3-3.6Z"/>
  </defs>
  {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?'translate(240 0) scale(-1 1)':undefined}>
   {/* Each feather has a bright ridge and a burnished underside. */}
   {[0,1,2,3].map(i=><g key={i} transform={'translate('+(4+13*i)+' '+(13+17*i)+') scale('+(1-.142*i)+' '+(1-.11*i)+')'}>
    <path d="M0 0 92 16 94 35 11 16Z" fill={metal} stroke="#291708" strokeWidth="2"/>
    <path d="M1 1 90 17 89 20 6 7Z" fill="#fff2b4"/>
    <path d="M8 10 91 25 94 34 12 15Z" fill="#663514" opacity=".52"/>
    <path d="M12 14 77 27" stroke="#ffd77a" strokeWidth="2"/>
   </g>)}
   <g fill={metal} stroke="#49240d" strokeWidth="1.2">
    <path d="M68 47Q67 67 95 87Q66 80 68 47Z"/>
    {[0,1,2,3].map(i=><path key={i} transform={'translate('+(71+i*i*1.7)+' '+(61+i*8)+') rotate('+(-i*14)+')'} d="M0 4Q-11 4-17-7Q-5-6 0 4Z M1 3Q-1-5 4-13Q10-2 1 3Z"/>)}
   </g>
   <path d="M37 93 9 95 18 108 10 121 49 117Z" fill={metal} stroke="#42230e" strokeWidth="2"/>
   <path d="M24 114 43 105 49 117Z" fill="#6b3c1c"/>
  </g>)}
  <path d="M120 11 165 26 160 65 148 81 120 98 92 81 80 65 75 26Z" fill={metal} stroke="#28170d" strokeWidth="3"/>
  <path d="M77 27 120 12 163 27 120 21Z" fill="#ffefb1"/>
  <path d="M120 19 156 31 152 62 142 75 120 89 98 75 88 62 84 31Z" fill={ink} stroke="#523016" strokeWidth="2.5"/>
  <path d="M86 32 120 21 154 32 120 27Z" fill="#fff" opacity=".19"/>
  <path d="M99 66 120 73 141 66 136 73 120 81 104 73Z" fill={edge}/>
  <text className="gg-rank-level" x="120" y="62" textAnchor="middle" fontFamily="system-ui,sans-serif" fontWeight="900" letterSpacing="-1" fontSize={[0,44,37,28][digits]} fill="#fff6d5" stroke="#0b1019" strokeWidth="3" paintOrder="stroke">{rank.level}</text>
  <g className="gg-earned-stars">
   {Array.from({length:rank.stars},(_,i)=>{
    const offset=i-(rank.stars-1)/2
    return <g key={i} transform={'translate('+(120+offset*26)+' '+(12+Math.abs(offset)*7)+')'}>
     <use href={'#'+uid+'-star'} stroke="#38210c" strokeWidth="3" fill={metal}/>
     <path d="M0-11V0L-11-3.1-3-3.6Z M0 0 5 2 11-3.1Z M0 0-6.8 10 0 5.6Z" fill="#fff2b1"/>
    </g>
   })}
  </g>
  <path d="M18 87Q120 78 222 87L216 116Q120 125 24 116Z" fill={edge} stroke="#311c0b" strokeWidth="2"/>
  <path d="M22 90Q120 82 218 90L213 113Q120 121 27 113Z" fill={ink}/>
  <text x="120" y="102" dominantBaseline="central" textAnchor="middle" fill="#ffe298"
   fontFamily="'Barlow Condensed', 'Arial Narrow',sans-serif" fontWeight="700" fontSize={size}
   letterSpacing={title.length>13?'.5':'1.4'}>{title}</text>
 </svg>
}
