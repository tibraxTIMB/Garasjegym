import test from 'node:test'
import assert from 'node:assert/strict'
import {deflateRawSync} from 'node:zlib'
import {createPersonalReader} from './personal-reader.mjs'
import {extractOriginalFit} from './original-fit-zip.mjs'
function crc32(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
const fixture=Buffer.alloc(30);fixture.write('.FIT',8)
function zip(method=8,name='original.fit'){
 const n=Buffer.from(name),p=method===8?deflateRawSync(fixture):fixture,crc=crc32(fixture)
 const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(method,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(p.length,18);l.writeUInt32LE(fixture.length,22);l.writeUInt16LE(n.length,26)
 const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(p.length,20);c.writeUInt32LE(fixture.length,24);c.writeUInt16LE(n.length,28)
 const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(c.length+n.length,12);e.writeUInt32LE(l.length+n.length+p.length,16)
 return Buffer.concat([l,n,p,c,n,e])
}
test('B19H extracts one bounded ZIP FIT, rejects paths and damaged data',()=>{
 assert.deepEqual(extractOriginalFit(zip()),fixture);assert.deepEqual(extractOriginalFit(zip(0)),fixture)
 assert.throws(()=>extractOriginalFit(zip(0,'../original.fit')));const b=zip(0);b[45]^=1;assert.throws(()=>extractOriginalFit(b));assert.throws(()=>extractOriginalFit(Buffer.alloc(40)))
})
test('B19H official original download is authenticated GET only',async()=>{
 const now=()=>1796370000000,jwt='a.'+Buffer.from(JSON.stringify({exp:now()/1000+86400})).toString('base64url')+'.c',calls=[]
 const reader=createPersonalReader({apiKey:'fixture',now,fetcher:async(url,o)=>{calls.push([url,o]);return o.method==='POST'?new Response(jwt):new Response(zip())}})
 assert.deepEqual(await reader.downloadOriginal('123'),fixture)
 assert.equal(calls[1][0],'https://personal.connectapi.garmin.com/download-service/files/activity/123')
 assert.equal(calls[1][1].method,'GET');assert.equal(calls[1][1].redirect,'error');assert.equal(reader.write,undefined)
 await assert.rejects(reader.downloadOriginal('../bad'));assert.equal(calls.length,2)
})
