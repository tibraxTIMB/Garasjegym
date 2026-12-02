import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8');
const props=readFileSync(new URL('../resources/properties/properties.xml',import.meta.url),'utf8');
test('fixed GG default matches settings; stored credentials are scoped to exact endpoint',()=>{
 assert.ok(source.includes('var endpoint="https://izwzwvlexqxqewzijhhd.supabase.co/functions/v1/garasjegym-watch"'));assert.ok(props.includes('https://izwzwvlexqxqewzijhhd.supabase.co/functions/v1/garasjegym-watch'));assert.match(source,/auth\["url"\]\.equals\(endpoint\)/);
});
test('pilot retains pending results and checks server save gate before sending',()=>{
 const begin=source.indexOf('    function sendPending(journal){'),end=source.indexOf('    function saved(',begin),body=source.slice(begin,end);
 assert.match(body,/if\(saveGate==false\)/);assert.match(body,/if\(saveGate==null\)\{checkAuth\(\);return;\}/);
 assert.ok(body.indexOf('if(saveGate==false)')<body.indexOf('request("save"'));
 assert.doesNotMatch(body,/\.ack\(|deleteValue/);
 assert.match(source,/saveGate==false\?"GG pilot – lokal logg"/);
});
