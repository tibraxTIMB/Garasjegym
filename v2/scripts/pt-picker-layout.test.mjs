import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=p=>readFileSync(new URL(p,import.meta.url),'utf8')
test('all PT scheduling dialogs portal outside app navigation',()=>{
 const s=source('../src/components/PTSchedule.jsx')
 assert.match(s,/createPortal\(/);assert.match(s,/,document\.body\)/)
 assert.equal((s.match(/<ScheduleModal label=/g)||[]).length,3)
 assert.match(source('../src/components/pt-schedule.css'),/body>\.gg-schedule-backdrop\{[^}]*z-index:2147483002!important/)
})
test('shared WOD picker scrolls without shrinking card rows and keeps actions usable',()=>{
 const s=source('../src/components/wod-picker-repair.css')
 assert.match(s,/\.wod-picker \.wod-picker-results\{display:flex!important;flex-direction:column!important/)
 assert.match(s,/\.wod-picker \.wod-picker-option\{flex:0 0 auto!important;grid-auto-rows:max-content!important/)
 assert.match(source('../src/components/WodPicker.jsx'),/disabled=\{saving\|\|\(multiple&&!draftIds\.length\)\|\|unavailableIds\.length>0\}/)
 assert.match(source('../src/components/pt-schedule.css'),/\.gg-schedule-dialog\.gg-schedule-choosing>\.wod-picker>\.wod-picker-results\{flex:1 1 auto;min-height:84px;max-height:none!important/)
})


test('calendar validation does not leave saving locked and delete requires confirmation',()=>{
 const s=source('../src/components/CalendarAdmin.jsx')
 const save=s.slice(s.indexOf('async function save(ev)'),s.indexOf('async function remove()'))
 assert.ok(save.indexOf('if(!cleanTitle)')<save.indexOf('mutationLock.current=true;setSaving(true)'))
 assert.ok(save.indexOf('durationMinutes>maxMinutes')<save.indexOf('mutationLock.current=true;setSaving(true)'))
 assert.match(save,/finally\{mutationLock.current=false;setSaving\(false\)\}/)
 assert.match(s,/if\(!await confirmation\.ask\(\{title:'Sletta avtalen\?'/)
 assert.match(s,/finally\{mutationLock.current=false;setRemoving\(false\)\}/)
 assert.doesNotMatch(s,/window\.confirm/)
 assert.match(s,/DnaChoice label="Avtaletype"/)
})
test('PT planning and date-less moves keep seven day choices; dated moves are date first',()=>{
 const s=source('../src/components/PTSchedule.jsx')
 const move=s.slice(s.indexOf('export function PTMoveDialog'),s.indexOf('export function PTDirectMoveDialog'))
 assert.equal((s.match(/DnaChoice label="Dag i programveka"/g)||[]).length,2)
 assert.match(s,/onChange=\{d=>setSlot\(week,d\)\}/)
 assert.match(move,/<label>Ny dato<DnaDateTimeInput type="date"/)
 assert.match(move,/\{!anchored&&<>.*DnaChoice label="Dag i programveka".*onChange=\{setDay\}.*\[1,2,3,4,5,6,7\]/)
 assert.match(move,/disabled=\{busy\|\|!dirty\|\|stale\}/)
 assert.match(move,/\.eq\('updated_at',fresh.updated_at\)/)
 assert.match(source('../src/components/pt-schedule.css'),/grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/)
})
