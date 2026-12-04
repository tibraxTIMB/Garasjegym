import {Buffer} from 'node:buffer'
// B19H: strict single-entry original activity ZIP, no disk extraction.
import {inflateRawSync} from 'node:zlib'
const MAX=32*1024*1024
const bad=()=>{throw Error('Unsupported or invalid original activity archive')}
function crc32(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function extractOriginalFit(zip){
 if(!Buffer.isBuffer(zip)||zip.length<22||zip.length>MAX)bad()
 const u16=i=>zip.readUInt16LE(i),u32=i=>zip.readUInt32LE(i)
 let e=-1
 for(let i=zip.length-22;i>=Math.max(0,zip.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===zip.length){e=i;break}
 if(e<0||u16(e+4)!==0||u16(e+6)!==0||u16(e+8)!==1||u16(e+10)!==1)bad()
 const c=u32(e+16),size=u32(e+12)
 if(c+size!==e||size<46||u32(c)!==0x02014b50||u16(c+34)!==0)bad()
 const flags=u16(c+8),method=u16(c+10),checksum=u32(c+16),packed=u32(c+20),length=u32(c+24),nl=u16(c+28),xl=u16(c+30),cl=u16(c+32),offset=u32(c+42)
 if(c+46+nl+xl+cl!==e||offset!==0||flags&~0x080e||![0,8].includes(method)||length<16||length>MAX||packed>MAX)bad()
 const name=zip.subarray(c+46,c+46+nl)
 if(!/^[A-Za-z0-9_.-]+\.fit$/i.test(name.toString('utf8'))||u32(0)!==0x04034b50||u16(6)!==flags||u16(8)!==method||u16(26)!==nl||!zip.subarray(30,30+nl).equals(name))bad()
 const p=30+nl+u16(28)
 if(p+packed>c)bad()
 if(!(flags&8)&&(u32(14)!==checksum||u32(18)!==packed||u32(22)!==length||p+packed!==c))bad()
 if(flags&8){let d=p+packed;if(c-d===16&&u32(d)===0x08074b50)d+=4;if(c-d!==12||u32(d)!==checksum||u32(d+4)!==packed||u32(d+8)!==length)bad()}
 const input=zip.subarray(p,p+packed),fit=method===0?Buffer.from(input):inflateRawSync(input,{maxOutputLength:MAX})
 if(fit.length!==length||crc32(fit)!==checksum||fit.toString('ascii',8,12)!=='.FIT')bad()
 return fit
}
