import test from 'node:test';
import assert from 'node:assert/strict';
import {newGroupRoster,updateGroupRoster,addGroupGuest,groupRosterLabel} from '../src/lib/groupRoster.js';
test('only valid station counts and self fixed at A',()=>{
 assert.deepEqual(newGroupRoster(5),[]);
 const r=newGroupRoster(4);
 assert.equal(groupRosterLabel(r,'A'),'Deg');
 assert.equal(updateGroupRoster(r,0,'guest'),r);
 assert.equal(groupRosterLabel(r,'D'),'Ledig');
});
test('guest numbering and optional names',()=>{
 let r=newGroupRoster(4);
 r=updateGroupRoster(r,1,'member','Brako');
 r=addGroupGuest(addGroupGuest(r));
 assert.deepEqual(['A','B','C','D'].map(x=>groupRosterLabel(r,x)),['Deg','Brako','Gjest 1','Gjest 2']);
 assert.equal(addGroupGuest(r),r);
 r=updateGroupRoster(r,3,'guest','S');
 assert.equal(groupRosterLabel(r,'D'),'S');
 assert.equal(groupRosterLabel(r,'C'),'Gjest 1');
 assert.equal(groupRosterLabel(r,'B'),'Brako');
});
test('clearing a slot removes name, labels never become owners',()=>{
 let r=updateGroupRoster(newGroupRoster(3),1,'guest','G');
 r=updateGroupRoster(r,1,'empty','G');
 assert.deepEqual(r[1],{kind:'empty',name:''});
 assert.equal(groupRosterLabel(r,'B'),'Ledig');
 assert.equal(groupRosterLabel(null,'C'),'C');
});
