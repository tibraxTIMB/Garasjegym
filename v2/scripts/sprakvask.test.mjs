import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
test('main navigation uses consistent destination names on mobile and desktop',()=>{
 const app=source('../src/App.jsx'),nav=source('../src/components/AppMobileNavigation.jsx');
 for(const [id,label] of [['oversikt','Heim'],['trening','Økt'],['timeplan','Kalender'],['mi-side','Mi side']]){
  assert.ok(app.includes("id: '"+id+"', label: '"+label+"'"),id);
  assert.ok(nav.includes("id === '"+id+"') return '"+label+"'"),id);
 }
 assert.ok(app.includes("label: 'PT'"));
 assert.ok(nav.includes("staff ? 'Drift' : 'PT'"));
});
test('primary actions and labels are plain and remain bound to existing actions',()=>{
 const review=source('../src/components/SessionStartReview.jsx'),home=source('../src/components/SimpleCustomerHome.jsx'),page=source('../src/components/MyPage.jsx');
 assert.match(review,/onClick=\{onStart\}><Play size=\{18\}\/> Start økta/);
 assert.doesNotMatch(review,/>Til klokka</);
 assert.match(home,/Registrer utført økt/);
 assert.match(page,/records:'Rekordar'/);
 assert.match(page,/history:'Treningslogg'/);
});
test('watch display and matching menu dispatch share vocabulary',()=>{
 const app=source('../../handgelenk/source/HandgelenkApp.mc'),view=source('../../handgelenk/source/Zifferblatt.mc');
 for(const label of ['Fri trening','Treningslogg','Klokka mi']){
  assert.ok(app.includes('opts.add("'+label+'")'),label);
 }
 assert.ok(app.includes('choice.equals("Klokka mi")'));
 assert.ok(view.includes('"Klokka mi"'));
});
