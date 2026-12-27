import {useId} from 'react'

export default function RankCrest({rank}){
 const id=useId().replace(/:/g,'')
 const metal='url(#'+id+'-metal)', enamel='url(#'+id+'-enamel)'
 return <div className="gg-rank-medal" aria-hidden="true">
  <div className="gg-rank-shield" data-digits={String(rank.level).length}>
   <svg viewBox="0 0 100 64" focusable="false">
    <defs>
     <linearGradient id={id+'-metal'} x2="0" y2="1">
      <stop stopColor="#fff7bf"/><stop offset=".28" stopColor="#ffc562"/>
      <stop offset=".55" stopColor="#b9651f"/><stop offset=".8" stopColor="#ffe191"/><stop offset="1" stopColor="#cc802a"/>
     </linearGradient>
     <linearGradient id={id+'-enamel'} x2=".35" y2="1">
      <stop stopColor={rank.gold?'#a75313':'#485979'}/><stop offset="1" stopColor={rank.gold?'#411908':'#0b1323'}/>
     </linearGradient>
    </defs>
    {[false,true].map(flip=><g key={String(flip)} transform={flip?'translate(100 0) scale(-1 1)':undefined} fill={metal}>
     <path d="M1 9 32 16 34 27 9 20Z M9 23 34 30 36 39 16 32Z M17 36 35 42 40 51 25 45Z"/>
     <path d="M2 10 30 16 30 19 7 14Z M10 24 30 30 30 32 14 27Z" fill="#fff4bd"/>
    </g>)}
    <path d="M50 3 76 12 73 41 65 53 50 63 35 53 27 41 24 12Z" fill={metal} stroke="#462813" strokeWidth="2"/>
    <path d="M26 13 50 5 74 13 50 11Z" fill="#fff6c5"/>
    <path d="M50 10 70 16 68 40 61 49 50 57 39 49 32 40 30 16Z" fill={enamel} stroke="#593415" strokeWidth="1.6"/>
    <path d="M32 17 50 12 68 17 50 20Z" fill="#fff" opacity=".16"/>
    <path d="M41 44 50 48 59 44 50 53Z" fill={metal}/>
    {rank.gold&&<path d="M37 1 45 6 50 0 55 6 63 1 60 10H40Z" fill="#fff5a2"/>}
   </svg>
   <b>{rank.level}</b>
  </div>
  <span className="gg-rank-stars">{[0,1,2].map(i=><span key={i} data-filled={i<rank.stars}>{i<rank.stars?'★':'☆'}</span>)}</span>
 </div>
}
