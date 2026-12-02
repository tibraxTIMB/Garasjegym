import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {reviewCatalogue,approvedFitMap,mappingReport} from './eisenbruecke-review.mjs';
import {watchGhostSignature,validateSplits} from './ghost.mjs';
const require=createRequire(new URL('../../v2/package.json',import.meta.url));
const {Profile}=await import(require.resolve('@garmin/fitsdk'));
test('official profile, reviewed identity, stale approvals and no implicit matches',()=>{
 const ex={id:'test',name:'Bench press',equipment:'barbell'};
 let r=reviewCatalogue([ex],Profile);assert.equal(r[0].approved,false);assert.equal(r[0].status,'alias_candidate');
 const a={exerciseId:'test',originalName:ex.name,equipment:ex.equipment,reviewed:true,reviewer:'synthetic reviewer',...r[0].candidates[0]};
 r=reviewCatalogue([ex],Profile,[a]);assert.equal(r[0].status,'approved');assert.deepEqual(approvedFitMap(r).test,{approved:true,categoryCode:0,exerciseCode:1});
 assert.equal(reviewCatalogue([{...ex,equipment:'dumbbell'}],Profile,[a])[0].status,'review_stale');
 assert.equal(reviewCatalogue([ex],Profile,[{...a,exerciseCode:999}])[0].status,'review_stale');
 assert.equal(mappingReport(r).counts.approved,1);
});
test('ghost only compares identical prescribed training, not historical text',()=>{
 const plan={wodId:'test',level:'rx',variant:'common',parts:[{id:'main',format:'AMRAP',seconds:300,items:[{id:'ex',reps:5,dose:'5 reps',previous:'old'}]}]};
 const sig=watchGhostSignature(plan);
 const next=structuredClone(plan);next.parts[0].items[0].previous='new';assert.equal(watchGhostSignature(next),sig);
 next.parts[0].items[0].reps=6;assert.notEqual(watchGhostSignature(next),sig);
 assert.deepEqual(validateSplits([10,20,30],30),[10,20,30]);assert.throws(()=>validateSplits([10,10],30));assert.throws(()=>validateSplits([31],30));
});
