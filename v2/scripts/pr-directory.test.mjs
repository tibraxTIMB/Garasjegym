import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {STANDARD_PR_LIFTS, buildPRDirectory, bestLoad, primaryPR, defaultPRUnit, isValidManualPR} from '../src/lib/prDirectory.js'
const source = path => readFileSync(new URL(path,import.meta.url),'utf8')

test('seven standard lifts exist even before the first workout', () => {
  assert.equal(STANDARD_PR_LIFTS.length, 7)
  const directory = buildPRDirectory()
  assert.equal(directory.length, 7)
  assert.ok(directory.some(item => item.name === 'Bench press'))
  assert.ok(directory.some(item => item.name === 'Clean and Jerk'))
})

test('manual and session-derived PRs share the same clickable exercise', () => {
  const directory = buildPRDirectory([{name:'Kettlebell Snatch'}],[{name:'Kettlebell Snatch',side:'right',type:'load',sessions:1,records:[{unit:'kg',value:24}]}],[{id:'manual',exercise_name:'Kettlebell Snatch · Høgre',result:'28',unit:'kg'}])
  const snatch = directory.find(item => item.name === 'Kettlebell Snatch')
  assert.equal(snatch.derived.length, 1)
  assert.equal(snatch.saved.length, 1)
  assert.equal(bestLoad(snatch), 28)
  assert.deepEqual(primaryPR(snatch), {value:28,unit:'kg'})
})

test('measurement defaults adapt to strength, height, holds and endurance', () => {
  assert.equal(defaultPRUnit('load'), 'kg')
  assert.equal(defaultPRUnit('height'), 'cm')
  assert.equal(defaultPRUnit('hold'), 'sek')
  assert.equal(defaultPRUnit('endurance'), 'meter')
  assert.equal(isValidManualPR({exerciseName:'Dead Hang',result:62,unit:'sek'}), true)
  assert.equal(isValidManualPR({exerciseName:'Dead Hang',result:0,unit:'sek'}), false)
  assert.equal(isValidManualPR({exerciseName:'Dead Hang',result:62,unit:'invalid'}), false)
})

test('manual PR save and deletion are authenticated and update the member screen', () => {
  const center = source('../src/components/ExercisePRCenter.jsx')
  const page = source('../src/components/MyPage.jsx')
  assert.match(center, /supabase\.auth\.getUser\(\)/)
  assert.match(center, /\.from\('personal_records'\)\.insert\(/)
  assert.match(center, /\.from\('personal_records'\)\.delete\(\)\.eq\('id', record\.id\)\.eq\('member_id', user\.id\)/)
  assert.match(center, /setSelectedKey\(key\)/)
  assert.match(page, /onRecordAdded=\{record=>setPrs\(/)
  assert.match(page, /onRecordDeleted=\{recordId=>setPrs\(/)
})

test('duplicate kettlebell deadlifts are hidden, never the kettlebell snatch', () => {
  const migration = source('../../supabase/migrations/20261122014000_hide_duplicate_kettlebell_deadlift.sql')
  assert.match(migration, /Kettlebell Deadlift \/ Markløft/)
  assert.match(migration, /Kettlebell markløft/)
  assert.doesNotMatch(migration, /WHERE name IN[^;]*'Kettlebell Snatch'/)
})

import {normalizePRPins,replacePRPin,readPRPins,writePRPins} from '../src/lib/prDirectory.js'
test('eight configurable slots, unique exercise identities, swap, clear and account isolation',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}
 const initial=readPRPins('a',storage);assert.equal(initial.length,8);assert.equal(initial[7],null)
 const pins=replacePRPin(initial,7,'Power Clean');assert.equal(pins[7],'power clean')
 const moved=replacePRPin(pins,0,'Power Clean');assert.equal(moved[0],'power clean');assert.equal(moved[7],initial[0])
 assert.equal(replacePRPin(moved,0,null)[0],null)
 assert.equal(writePRPins('a',moved,storage),true);assert.deepEqual(readPRPins('a',storage),moved);assert.deepEqual(readPRPins('b',storage),initial)
 assert.deepEqual(normalizePRPins(['Power Clean','power clean']).slice(0,2),['power clean',null])
 assert.equal(writePRPins('',pins,storage),false)
})

import {swapPRPins} from '../src/lib/prDirectory.js'
test('drag and accessible arrow reorder preserve all eight slots, including empty ones',()=>{const p=normalizePRPins(['Power Clean','Squat Clean']);const moved=swapPRPins(p,0,7);assert.equal(moved[7],'power clean');assert.equal(moved[0],null);assert.equal(moved[1],'squat clean');assert.deepEqual(swapPRPins(p,0,-1),p);assert.deepEqual(swapPRPins(p,1,1),p)})
