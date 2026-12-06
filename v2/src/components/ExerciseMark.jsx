import {exerciseMark,motionIdentity} from '../lib/exerciseMark.js'
const paths={
 pause:'M9 5v14 M15 5v14',
 complex:'M12 3 3 8l9 5 9-5-9-5 M3 12l9 5 9-5 M3 16l9 5 9-5',
 core:'M5 17h15 M5 17v3 M19 17v3 M8 15l5-3 3-7 M13 12l5-5 M6 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
 box:'M4 21v-7h16v7 M4 17h16 M12 11V3 M9 6l3-3 3 3',
 row:'M3 20h18 M5 18l4-5 5 4h5 M9 13l4-5 5 2 M13 8l-3-3 M16 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M19 17v3',
 bike:'M2 17a4 4 0 1 0 8 0 4 4 0 0 0-8 0 M14 17a4 4 0 1 0 8 0 4 4 0 0 0-8 0 M6 17l5-9 7 9H6 M9 8h5 M16 5h3l-1 12',
 rope:'M5 12V8a7 7 0 0 1 14 0v4 M3 12h4v7H3z M17 12h4v7h-4z',
 trx:'M12 3v3 M6 18l6-12 6 12 M3 18h6v3H3z M15 18h6v3h-6z',
 kettlebell:'M8 8V6a4 4 0 0 1 8 0v2 M7 9a8 8 0 1 0 10 0z',
 dumbbell:'M8 12h8 M4 7h4v10H4z M16 7h4v10h-4z M2 10v4 M22 10v4',
 barbell:'M2 12h20 M5 7v10 M8 5v14 M16 5v14 M19 7v10',
 ball:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M3 12h18 M12 3c4 4 4 14 0 18 M12 3c-4 4-4 14 0 18',
 hang:'M3 4h18 M8 4v5l4 4 4-4V4 M12 13v4l-3 4 M12 17l3 4 M12 8v1',
 burpee:'M3 20h18 M5 17l5-5 7 3h4 M10 12l1-5 4-3 M5 17l-2 3 M17 15v5',
 squat:'M14 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M13 8l-4 6 7 2-3 5 M9 14l-4 7 M13 9l7 3',
 push:'M3 20h18 M5 17l10-5 3 3v5 M5 17l-2 3 M20 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
 mobility:'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M3 10l9 3 9-3 M12 8v5l-6 7 M12 13l6 7',
 cardio:'M3 12h4l3-6 4 12 3-6h4',
 bench:'M3 11h18v3H3z M6 14v6 M18 14v6',
 body:'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M12 8v6 M5 11l7-3 7 3 M12 14l-5 7 M12 14l5 7'
}
// BEWEGUNGSWERK: display-only pose library. Unknown movements retain the legacy mark.
// Coordinates: head, shoulder, hip, knee, foot, elbow, hand, alternate knee/foot.
const poses={
 gtoh:[32,12,32,23,32,39,25,49,25,58,20,15,20,5,39,49,39,58],
 halo:[32,18,32,28,32,42,25,50,25,59,18,24,24,9,39,50,39,59],
 busDriver:[25,13,25,24,25,39,18,49,18,58,41,24,52,25,32,49,32,58],
 pinch:[32,12,32,23,32,39,25,49,25,58,44,35,44,48,39,49,39,58],
 overheadLunge:[31,13,31,24,31,39,48,39,49,58,18,15,18,5,17,49,8,58],
 chop:[32,13,31,24,30,39,21,49,18,58,43,19,54,9,42,49,44,58],
 bearCarry:[32,12,32,23,32,39,24,49,21,58,45,35,34,29,42,49,46,58],
 overheadCarry:[32,12,32,23,32,39,21,49,16,58,18,16,18,5,44,47,50,58],
 chestPass:[25,13,25,24,25,39,18,49,18,58,42,24,53,24,32,49,32,58],
 dipSupport:[32,12,32,23,32,39,27,49,27,58,20,32,20,41,37,49,37,58],
 dipLsit:[32,12,32,23,32,39,48,39,59,39,20,32,20,41,47,43,59,43],
 dipTuck:[32,12,32,23,32,39,48,30,49,43,20,32,20,41,44,32,45,45],
 invertedRow:[18,30,25,34,43,43,51,48,59,55,19,21,19,10],
 inclinePush:[18,25,25,32,42,43,50,49,58,58,20,42,17,45],
 hangLsit:[32,18,32,28,32,43,45,43,58,43,18,17,18,5,45,47,58,47],
 copenhagen:[13,24,22,32,37,35,48,35,58,35,20,46,16,57,42,48,51,55],
 pikePush:[17,46,24,35,37,18,48,30,53,43,15,48,12,58],
 boxSquat:[29,13,28,24,21,40,39,40,31,58,40,27,46,25],
 declinePush:[13,34,21,39,39,37,48,36,57,34,17,48,15,58],
 boxBridge:[12,48,21,49,34,33,48,31,57,43,20,57,31,57],
 seatedTuck:[25,13,24,24,26,40,45,33,53,43,15,38,12,44],
 figureEight:[32,15,31,25,30,38,19,48,15,58,43,35,40,49,43,48,49,58],
 bottomUp:[32,16,32,26,32,41,25,50,25,59,43,34,43,19,39,50,39,59],
 singleRdl:[46,20,36,27,22,37,23,48,25,58,40,40,42,52,12,26,5,17],
 cossack:[28,15,27,26,23,40,14,43,10,58,37,31,29,23,43,45,57,58],
 seatedRotation:[24,20,22,30,23,46,42,37,54,52,37,30,47,32,39,40,51,55],
 inclineClimber:[18,25,25,32,42,43,36,34,30,42,20,42,17,45,50,49,58,58],

 hipSwitch:[29,15,29,26,29,45,48,48,53,57,20,37,17,49,12,48,24,59],
 rockBack:[45,25,37,33,20,44,19,54,9,57,42,45,50,57,33,49,55,57],
 bandWalk:[32,12,32,23,31,39,18,47,10,58,42,31,46,39,43,47,54,58],
 bearCrawl:[47,31,39,36,23,36,13,47,6,56,44,47,48,58,29,47,25,58],
 childPose:[50,49,38,44,20,37,17,53,5,54,48,51,60,55],
 downDog:[48,40,42,34,29,17,17,37,8,58,50,46,57,58],
 hipCars:[32,12,32,23,32,39,43,36,50,46,42,27,48,22,27,48,27,58],
 openBook:[12,44,22,44,37,44,47,32,54,46,23,25,23,8,47,36,57,48],
 pallof:[32,12,32,23,32,39,25,49,25,58,42,26,55,26,39,49,39,58],
 shoulderCars:[32,13,32,24,32,39,25,49,25,58,42,15,43,5,39,49,39,58],
 balance:[32,12,32,23,32,39,32,49,32,58,44,24,55,22,17,39,17,51],
 wallSlide:[32,13,32,24,32,39,26,49,26,58,44,25,44,10,38,49,38,58],
 wristCircle:[32,12,32,23,32,39,25,49,25,58,43,35,52,30,39,49,39,58],
 hangingKnee:[32,18,32,28,32,43,45,32,47,45,18,17,18,5,39,34,39,47],
 threadNeedle:[44,40,36,36,20,28,20,47,10,57,29,43,12,48,29,48,23,58],

 burpeeBox:[47,33,40,40,25,43,12,51,5,57,46,48,40,57],
 burpeePullup:[32,12,32,22,32,39,28,49,28,57,14,25,18,5,37,49,37,57],
 burpeeJump:[32,13,30,24,26,38,39,43,47,51,42,20,54,17],
 overheadSquat:[29,12,27,22,21,36,39,40,31,58,15,12,9,4],
 cleanPull:[32,10,32,21,30,37,26,49,26,58,39,30,33,35,39,49,39,58],
 handstand:[32,48,32,40,32,23,27,14,27,5,21,50,19,59,37,14,37,5],
 handstandPushup:[32,53,32,43,32,26,29,15,29,5,19,45,17,59,36,15,36,5],
 toesBar:[32,17,32,28,32,44,46,28,49,6,20,17,20,5,42,29,45,6],
 pistol:[24,15,23,26,18,39,34,42,25,58,36,31,46,31,41,40,58,40],
 broadJump:[37,14,32,24,25,38,40,44,51,52,44,21,54,16,34,45,43,54],
 floorPress:[13,48,23,49,43,49,49,39,59,58,23,30,23,17],
 raise:[32,11,32,22,32,39,26,49,26,58,45,25,57,25,39,49,39,58],
 triceps:[31,12,31,23,31,39,25,49,25,58,42,14,33,5,39,49,39,58],
 pullover:[15,30,23,39,44,39,53,44,57,58,12,22,5,17],
 pulldown:[32,12,32,23,32,39,48,40,48,58,43,25,46,14,22,40,22,58],
 legPress:[14,33,23,39,31,49,44,36,58,26,26,46,34,48],
 devil:[32,12,32,23,32,39,24,49,24,58,18,16,17,6,40,49,40,58],
 windmill:[43,34,36,28,22,40,25,49,25,58,40,15,40,5,39,49,39,58],
 getup:[31,14,30,24,25,43,44,34,54,53,32,13,32,5,15,51,7,58],
 birdDog:[45,28,38,35,21,38,21,50,12,53,48,35,59,34,10,36,3,33],
 catCow:[45,39,38,32,20,29,19,48,8,52,41,45,42,57],
 ankle:[32,13,30,23,27,39,45,43,47,58,40,25,55,24,19,48,12,58],
 rotation:[31,15,31,25,30,42,46,43,51,58,43,23,56,18,17,46,12,58],
 shoulderMobility:[32,12,32,23,32,39,25,49,25,58,17,19,7,12,39,49,39,58],
 sidePlank:[49,30,42,38,26,43,15,51,5,57,42,22,42,9],
 sideLeg:[12,43,21,47,34,47,43,30,58,23,14,54,24,54,46,49,59,54],
 hollow:[12,36,20,43,34,47,47,40,58,30,12,27,5,22],
 sideBend:[34,17,29,28,25,45,40,46,49,57,19,14,10,8],
 prone:[46,34,39,41,26,48,15,43,5,34,48,40,59,31],
 heelSlide:[12,49,20,49,34,49,45,33,56,51,19,57,31,57,46,50,60,50],
 climber:[48,24,41,34,26,39,38,47,24,55,45,46,44,58,13,49,5,57],
 hamCurl:[12,46,21,47,34,37,48,35,55,40,21,55,34,55],
 ski:[38,20,32,29,20,42,32,47,30,58,43,39,50,49],
 thruster:[32,12,32,22,31,38,23,48,23,58,18,15,17,5,40,48,40,58],

 squat:[29,12,27,22,21,36,39,40,31,58,40,25,46,21],
 frontSquat:[29,12,27,22,21,36,39,40,31,58,39,23,31,19],
 deadlift:[39,16,34,24,18,38,32,42,30,58,36,40,37,53],
 // Jefferson curl: flexed trunk and near-straight legs, not a biceps curl.
 jeffersonCurl:[46,43,39,34,23,27,24,44,24,58,43,44,43,54],
 rdl:[47,18,39,25,17,36,24,46,24,58,43,39,46,51],
 overhead:[32,14,32,24,32,40,23,49,21,58,19,16,17,6,42,49,44,58],
 pushPress:[32,14,32,24,29,39,20,47,17,58,19,17,17,6,42,47,45,58],
 jerk:[32,14,32,24,32,40,20,48,9,58,19,17,17,6,45,47,57,58],
 clean:[31,11,28,21,22,37,38,42,31,58,40,27,30,19],
 snatch:[31,15,29,24,21,39,40,43,32,58,17,16,10,5],
 bench:[13,32,22,40,43,40,53,43,58,58,22,26,22,13],
 incline:[16,17,24,26,39,40,50,45,56,58,25,15,32,5],
 pushup:[49,31,42,38,26,44,13,51,6,56,49,48,43,57],
 plank:[49,28,40,36,26,43,12,50,5,56,38,50,53,56],
 burpee:[47,33,40,40,25,43,12,51,5,57,46,48,40,57],
 row:[28,14,25,24,36,44,50,32,57,49,35,33,47,30],
 bentRow:[48,19,39,26,18,35,29,46,26,58,35,39,43,31],
 uprightRow:[32,10,32,21,32,38,25,48,25,58,15,25,31,30,39,48,39,58],
 curl:[32,10,32,21,32,38,25,48,25,58,34,35,43,24,39,48,39,58],
 lunge:[31,12,30,23,31,39,48,39,49,58,22,34,22,46,17,49,8,58],
 step:[24,10,25,21,28,35,45,34,45,43,18,31,16,41,20,46,18,58],
 jump:[31,11,30,21,25,34,42,37,39,48,41,17,48,10],
 aroundWorld:[32,10,32,21,32,39,24,49,22,58,44,29,49,35,40,49,42,58],
 swing:[28,12,29,22,25,39,34,48,31,58,42,25,53,25],
 carry:[32,10,32,21,31,38,20,48,15,58,43,34,44,47,43,47,48,58],
 hang:[32,18,32,28,32,43,28,52,28,60,18,17,18,5,37,52,37,60],
 pullup:[32,12,32,22,32,39,28,49,28,57,14,25,18,5,37,49,37,57],
 dip:[32,10,32,22,30,38,40,48,33,58,19,30,24,38],
 situp:[35,16,30,25,20,48,42,37,55,53,41,24,47,18],
 legRaise:[13,48,21,48,34,48,40,29,47,13,18,55,31,55],
 deadBug:[11,45,21,47,34,47,35,25,52,25,21,34,21,18,48,44,59,42],
 bridge:[12,49,20,49,36,32,49,36,55,56,22,56,34,56],
 rollout:[44,28,37,34,24,42,13,55,5,55,47,41,56,51],
 stretch:[34,12,32,23,24,40,44,42,50,58,45,19,54,11,15,49,5,58],
 run:[35,10,32,21,29,38,44,43,52,58,19,29,13,19,16,42,8,53],
 rope:[32,10,32,21,32,39,26,48,25,56,17,32,12,37,38,48,39,56],
 bike:[42,13,36,23,24,35,41,40,30,49,47,31,51,32,22,48,30,49],
 trx:[40,16,34,24,24,39,16,49,10,58,45,23,52,15],
 wallSit:[23,12,23,23,23,38,42,38,42,58,33,30,42,30],
 throw:[32,14,32,24,30,39,23,49,23,58,45,17,49,8,39,49,39,58],
 calf:[32,10,32,21,32,39,26,49,28,55,42,27,44,37,38,49,40,55]
}
// Cluster = squat clean directly into a thruster. Two compact silhouettes distinguish it from either movement alone.
function ClusterFigure({gear}){
 const equipment='var(--gg-motion-equipment, #e6a046)'
 return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
 <g stroke="currentColor" strokeWidth="3.3"><circle cx="15" cy="21" r="3.6" fill="currentColor" stroke="none"/><path d="M15 27L10 39L22 42L17 55M10 39L4 47L7 55M15 27L24 32L20 26"/><circle cx="46" cy="19" r="3.6" fill="currentColor" stroke="none"/><path d="M46 25V40L40 48L40 55M46 40L52 48L52 55M46 25L38 16L38 8M46 25L54 16L54 8"/></g>
 <g stroke={equipment} strokeWidth="2">{gear==='db'?<path d="M14 25H24M14 22V28M24 22V28M34 8H42M34 5V11M42 5V11M50 8H58M50 5V11M58 5V11"/>:<path d="M3 26H29M6 22V30M26 22V30M32 8H60M35 4V12M57 4V12"/>}<path d="M27 43Q33 35 34 26M30 29L34 25L37 29" strokeDasharray="2 2"/></g></svg>
}
function MotionFigure({identity}){
 if(identity.pose==='cluster')return <ClusterFigure gear={identity.gear}/>
 const {pose,gear}=identity,p=poses[pose]||poses.stretch
 const [hx,hy,sx,sy,px,py,kx,ky,fx,fy,ex,ey,wx,wy,k2x=kx-8,k2y=ky,f2x=fx-8,f2y=fy]=p
 const barY=['squat','frontSquat','clean'].includes(pose)?sy-3:wy
 const stand=['step','jump','burpeeBox'].includes(pose),bench=['bench','incline','pullover'].includes(pose)
 return <svg width="100%" height="100%" viewBox="0 0 64 64" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
 {pose==='aroundWorld'&&<path d="M8 35C8 25 56 25 56 35" stroke="var(--gg-motion-equipment, #e6a046)" strokeWidth="2.3" strokeDasharray="3 3" opacity=".7"/>}
 <g stroke="currentColor" opacity=".38" strokeWidth="4"><path d={`M${px} ${py} L${k2x} ${k2y} L${f2x} ${f2y}`}/></g>
 <g stroke="var(--gg-motion-equipment, #e6a046)" strokeWidth="2.5">
 {['boxSquat','seatedTuck'].includes(pose)&&<path d="M8 43H33V59H8Z"/>}
 {['pikePush','declinePush','boxBridge'].includes(pose)&&<path d="M47 43H63V59H47Z"/>}
 {pose==='copenhagen'&&<path d="M46 36H63V59H46Z"/>}
 {['inclinePush','inclineClimber'].includes(pose)&&<path d="M4 45H24V59H4Z"/>}
 {pose==='invertedRow'&&<path d="M5 10H56M5 10V60M56 10V60"/>}
 {pose==='gtoh'&&<path d="M49 50V10M45 14L49 10L53 14" strokeDasharray="3 2"/>}
 {pose==='halo'&&<path d="M9 17C9 2 55 2 55 17M51 13L55 17L59 13"/>}
 {pose==='figureEight'&&<path d="M13 46C13 37 23 37 32 46S51 55 51 46S41 37 32 46S13 55 13 46" strokeDasharray="3 2"/>}
 {stand&&<path d="M38 44H61V59H38Z M38 49H61"/>}
 {bench&&<path d="M5 43H47M12 43V59M43 43V59"/>}
 {['hang','pullup','burpeePullup','hangingKnee','toesBar','hangLsit'].includes(pose)&&<path d="M8 5H56M9 5V60M55 5V60"/>}
 {['dip','dipSupport','dipLsit','dipTuck'].includes(pose)&&gear!=='suspension'&&<path d="M9 38H48M11 38V60M47 38V60"/>}
 {['wallSit','handstand','handstandPushup','ankle','wallSlide'].includes(pose)&&<path d="M17 4V60H60"/>}
 {pose==='row'&&<path d="M4 54H60M8 54V60M56 54V60M51 48L59 28M47 30L59 28"/>}
 {pose==='bike'&&<path d="M5 50a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M43 50a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M14 50L24 35L52 50H14M52 50L51 32"/>}
 {pose==='rope'&&<path d="M12 37Q2 0 32 3Q62 0 52 37"/>}
 {pose==='trx'&&<path d="M61 2L52 15M58 2L49 17"/>}
 {pose==='ski'&&<path d="M57 3V58H46M57 3L50 9L50 49M53 3L44 11L43 45"/>}
 {pose==='legPress'&&<path d="M6 57H61M10 32L30 52H40M45 15L62 31M50 20L57 12"/>}
 {pose==='pulldown'&&<path d="M8 59V4H55M46 4V14M15 14H49M14 42H42"/>}
 {pose==='rollout'&&<circle cx="57" cy="54" r="5"/>}
 </g>
 <g stroke="currentColor" strokeWidth="5" fill="none"><path d={pose==='jeffersonCurl'?`M${sx} ${sy} Q32 23 ${px} ${py} L${kx} ${ky} L${fx} ${fy} M${sx} ${sy} L${ex} ${ey} L${wx} ${wy}`:`M${sx} ${sy} L${px} ${py} L${kx} ${ky} L${fx} ${fy} M${sx} ${sy} L${ex} ${ey} L${wx} ${wy}`}/></g>
 {pose==='aroundWorld'&&<path d="M32 21L20 29L15 35" stroke="currentColor" strokeWidth="4"/>}
 <circle cx={hx} cy={hy} r="5" fill="currentColor"/>
 <g stroke="var(--gg-motion-equipment, #e6a046)" strokeWidth="2.4">
 {['bar','ez'].includes(gear)&&pose==='burpee'&&<path d="M39 54H61M44 49V59M56 49V59"/>}
 {['bar','ez'].includes(gear)&&pose!=='burpee'&&<><path d={`M${Math.max(3,wx-23)} ${barY} H${Math.min(61,wx+23)}`}/><path d={`M${Math.max(5,wx-20)} ${barY-5}v10 M${Math.min(59,wx+20)} ${barY-5}v10`}/></>}
 {gear==='db'&&<path d={`M${wx-6} ${wy}h12 M${wx-6} ${wy-4}v8 M${wx+6} ${wy-4}v8`}/>}
 {pose==='aroundWorld'&&<path d="M56 35C56 45 8 45 8 35M5 39L8 35L12 39" strokeWidth="2.3"/>}
 {gear==='plate'&&<><circle cx={wx} cy={wy} r="7"/><circle cx={wx} cy={wy} r="2"/></>}
 {gear==='kb'&&pose==='bottomUp'&&<><path d={`M${wx-4} ${wy-2}v3q4 5 8 0v-3`}/><circle cx={wx} cy={wy-7} r="5" fill="var(--gg-motion-equipment, #e6a046)"/></>}
 {gear==='kb'&&pose!=='bottomUp'&&<><path d={`M${wx-4} ${wy+2}v-3q4 -5 8 0v3`}/><circle cx={wx} cy={wy+7} r="5" fill="var(--gg-motion-equipment, #e6a046)"/></>}
 {gear==='ball'&&<circle cx={wx} cy={wy} r="6" fill="var(--gg-motion-equipment, #e6a046)"/>}
 {gear==='suspension'&&<path d={`M61 3L${wx} ${wy} M56 3L${wx-4} ${wy+3}`}/>}
 {gear==='cable'&&<path d={`M60 58V4L${wx} ${wy}`}/>}
 {pose==='bandWalk'&&<path d="M12 52H53" strokeDasharray="3 2"/>}
 {gear==='band'&&pose!=='bandWalk'&&<path d={`M${wx} ${wy} L${fx} ${fy}`} strokeDasharray="3 2"/>}
 {gear==='landmine'&&<path d={`M5 59L${wx} ${wy} M${wx-3} ${wy+4}l6 4`}/>}
 </g></svg>
}
export default function ExerciseMark({exercise,size=32}){
 const mark=exerciseMark(exercise),identity=motionIdentity(exercise)
 return <span className="gg-exercise-mark" data-mark={mark} data-motion={identity?.pose||'fallback'} aria-hidden="true" style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:size,height:size,minWidth:size,flexShrink:0}}>{identity?<MotionFigure identity={identity}/>:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[mark]||paths.body}/></svg>}</span>
}
