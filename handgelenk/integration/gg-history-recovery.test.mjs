import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../source/Bruecke.mc', import.meta.url), 'utf8');
const app = readFileSync(new URL('../source/HandgelenkApp.mc', import.meta.url), 'utf8');
const display = readFileSync(new URL('../source/Zifferblatt.mc', import.meta.url), 'utf8');

function bridge() {
    // Execute the actual history methods with syntax/runtime shims, not a second model.
    const start = Math.max(source.indexOf('    function resetGGHistory('), 0) || source.indexOf('    function loadGGHistory(');
    const end = source.indexOf('    function sendPending(', start);
    assert.ok(start > 0 && end > start);
    const ctx = vm.createContext({
        Ui: {requestUpdate() {}}, L: {Dictionary: Object, Array, String: {[Symbol.hasInstance]: v => typeof v === 'string'}},
        Time: {now: () => ({value: () => 100})}, maxValue: Math.max, minValue: Math.min,
        token: 'paired', ggHistory: [], ggHistoryPos: 0, ggHistoryOffset: 0,
        ggHistoryRequested: 0, ggHistoryWanted: null, ggHistoryMore: false,
        ggHistoryOlder: false, busy: false, authAt: 0, authDenied: false,
        network: true, method: n => n,
    });
    vm.runInContext(`
        String.prototype.equals = function (other) {return String(this) === other;};
        function request(action, body, cb) {
            if (!network) return false;
            busy = true;
            return true;
        }
        ${source.slice(start,end)
            .replace(/\s+as (?:L\.[A-Za-z]+|Null|Pc\.Iterator)(?: or (?:L\.[A-Za-z]+|Null|Pc\.Iterator))*/g,'')
            .replace(/ as Void/g,'')
            .replace('method(:historyDone)','method("historyDone")')
            .replace('"offset"=>','"offset":')
            .replaceAll('.size()', '.length')
            .replace(/^    function (.*)/gm,'function $1')}
    `,ctx);
    return ctx;
}
const row = i => ({title: 'Økt ' + i, date: '2026-12-01', format:'Styrke'});
const page = (offset, more = true) => ({offset, more, rows: Array.from({length: 12}, (_,i) => row(offset+i))});

test('failed button page request cannot put a later refresh on its last row', () => {
    const c = bridge();
    c.loadGGHistory(12); c.historyDone(200,page(12));
    c.network = false;
    c.stepGGHistory(-1);
    assert.equal(c.ggHistoryStatus, 'GG nettfeil');
    assert.equal(c.ggHistoryOffset, 12, 'keep the existing page on transport failure');
    c.network = true;
    c.loadGGHistory(0); c.historyDone(200,page(0));
    assert.equal(c.ggHistoryPos,0);
    assert.equal(c.ggHistoryRow().title,'Økt 0');
});

test('successful physical-button newer-page request lands at the preceding row', () => {
    const c = bridge();
    c.loadGGHistory(12); c.historyDone(200,page(12));
    c.stepGGHistory(-1); c.historyDone(200,page(0));
    assert.equal(c.ggHistoryPos,11);
    assert.equal(c.ggHistoryRow().title,'Økt 11');
});

test('authentication denial clears rows and all pagination, but not local options', () => {
    for (const code of [401,403]) {
        const c = bridge();
        c.loadGGHistory(12); c.historyDone(200,page(12));
        c.loadGGHistory(0); c.historyDone(code,null);
        assert.equal(c.ggHistoryRow(),null);
        assert.equal(c.ggHistoryOffset,0);
        assert.equal(c.ggHistoryMore,false);
        assert.equal(c.authDenied,true);
    }
    assert.match(app, /factory\.add\(menu,"#local","Klokkelogg",null\)/);
});

test('an unpaired watch has no stale page or pager state', () => {
    const c = bridge();
    c.loadGGHistory(12); c.historyDone(200,page(12));
    c.token = null;
    c.loadGGHistory(0);
    assert.equal(c.ggHistoryRow(),null);
    assert.equal(c.ggHistoryOffset,0);
    assert.equal(c.ggHistoryMore,false);
    assert.equal(c.ggHistoryStatus,'Kople til GG');
});

test('failed refresh is explicit in native menu and on cached-row screen', () => {
    assert.match(app,/menu\.setFooter\(bridge\.ggHistoryStatus\)/);
    assert.match(display, /v\.bridge\.ggHistoryFailed\(\)/);
});
