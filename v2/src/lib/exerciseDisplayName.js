// Presentation aliases do not change exercise IDs, historical names or records.
const key=name=>String(name??'').trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ')
const rackNames=new Map([
 ['br reverse lunge','Bakre rack · steg bakover'],['br reverse lunges','Bakre rack · steg bakover'],
 ['back rack reverse lunge','Bakre rack · steg bakover'],['back rack reverse lunges','Bakre rack · steg bakover'],
 ['fr reverse lunge','Fremre rack · steg bakover'],['fr reverse lunges','Fremre rack · steg bakover'],
 ['front rack reverse lunge','Fremre rack · steg bakover'],['front rack reverse lunges','Fremre rack · steg bakover'],
 ['barbell reverse lunge','Steg bakover'],['barbell reverse lunges','Steg bakover'],
 ['back rack lunge','Bakre rack'],['back rack lunges','Bakre rack'],
 ['front rack lunge','Fremre rack'],['front rack lunges','Fremre rack']
])
export function exerciseDisplayName(name){const n=key(name);return rackNames.has(n)||n==='barbell lunge'||n==='barbell lunges'?'Barbell Lunges':name}
export function exerciseTechniqueDetail(name){return rackNames.get(key(name))||''}
