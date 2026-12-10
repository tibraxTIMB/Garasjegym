import test from 'node:test';import assert from 'node:assert/strict';import {weekDates,validatePlan,dailyChange,visibleWeekAssignments} from '../src/lib/wodWeekPlanner.js';
const wod={id:'w',is_published:true,is_archived:false};
test('week date boundaries and DST',()=>{assert.deepEqual(weekDates('2026-12-31'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);assert.equal(weekDates('2027-03-28')[6],'2027-03-28')});
test('future scheduling, time and deadline validation, privacy',()=>{const x={wod,date:'2026-12-09',today:'2026-12-02'};assert.doesNotThrow(()=>validatePlan(x));assert.throws(()=>validatePlan({...x,date:'2026-12-01'}));assert.throws(()=>validatePlan({...x,time:'25:00'}));assert.throws(()=>validatePlan({...x,deadline:'2026-12-08'}));assert.throws(()=>validatePlan({...x,wod:{...wod,is_published:false}}));assert.doesNotThrow(()=>validatePlan({...x,mode:'assign',wod:{...wod,is_published:false}}));});
test('never silently replace occupied dates',()=>{const old={wod_id:'a',is_published:true};assert.equal(dailyChange(null,old),'insert');assert.equal(dailyChange(old,old),'unchanged');assert.throws(()=>dailyChange(old,{...old,wod_id:'b'}));assert.equal(dailyChange(old,{...old,wod_id:'b'},true),'update');});
test('planned assignments only, not cancelled',()=>{const days=weekDates('2026-12-02');assert.equal(visibleWeekAssignments([{scheduled_date:'2026-12-02',status:'assigned'},{scheduled_date:'2026-12-02',status:'cancelled'},{scheduled_date:'2026-12-09',status:'assigned'}],days).length,1)});

import {readFileSync} from 'node:fs';
test('appointment dialogs are body portals above mobile navigation with reachable actions',()=>{
 const app=readFileSync(new URL('../src/components/CalendarAdmin.jsx',import.meta.url),'utf8')
 const css=readFileSync(new URL('../src/components/wod-week-planner.css',import.meta.url),'utf8')
 assert.match(app,/showForm&&createPortal\(<div className="calendar-modal-backdrop gg-calendar-portal"/)
 assert.match(app,/detail&&createPortal\(<div className="calendar-modal-backdrop gg-calendar-portal"/)
 assert.match(app,/<\/form><FlowConfirmDialog dialog=\{confirmation.dialog\} onClose=\{confirmation.finish\}\/><\/div>,document.body\)/)
 assert.match(css,/body:has\(> \.gg-calendar-portal\) \.app-mobile-nav\{visibility:hidden!important/)
 assert.match(css,/\.gg-calendar-form \.calendar-modal-actions\{position:sticky;bottom:0/)
})
test('daily search shows unpublished matches, blocks shared publication, distinguishes draft action',()=>{
 const app=readFileSync(new URL('../src/components/WodWeekPlanner.jsx',import.meta.url),'utf8')
 assert.match(app,/const filtered=wods.filter\(w=>!search.trim\(\)/)
 assert.match(app,/Utkast i biblioteket/)
 assert.match(app,/selected&&!selected.is_published/)
 assert.match(app,/mode==='daily'&&\(!selected.is_published/)
 assert.match(app,/published\?\(classId\?'Publiser gruppe-WOD'/)
 assert.match(app,/'Lagre utkast'/)
})

import {appointmentDuration,appointmentEnd} from '../src/lib/calendarView.js'
test('KLEINWERK preserves duration and handles midnight without a second date entry',()=>{
 assert.equal(appointmentDuration('2026-12-09T17:00','2026-12-09T17:45'),45)
 assert.equal(appointmentEnd('2026-12-09T17:00',45),'2026-12-09T17:45')
 assert.equal(appointmentEnd('2026-12-09T23:45',30),'2026-12-10T00:15')
 for(const invalid of ['',null,undefined])assert.equal(appointmentEnd(invalid,45),'')
 assert.equal(appointmentEnd('2026-12-09T17:00',0),'')
 assert.equal(appointmentDuration('2026-12-09T18:00','2026-12-09T17:00'),null)
})

 test('planner remains above app navigation but below both shared choice sheets',()=>{
 const read=name=>readFileSync(new URL('../src/components/'+name,import.meta.url),'utf8');
 const planner=Number(read('wod-week-planner.css').match(/body > \.calendar-modal-backdrop\.gg-week-backdrop\{[^}]*z-index:(\d+)/)[1]);
 const native=Number(read('mobile-native-controls.css').match(/\.gg-native-select-backdrop\{z-index:(\d+)/)[1]);
 const garage=Number(read('garage-select.css').match(/\.gg-select-backdrop\{[^}]*z-index:(\d+)/)[1]);
 assert.ok(planner>=2147483000);assert.ok(planner<native);assert.ok(planner<garage);
 });
