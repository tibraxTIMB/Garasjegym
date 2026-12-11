// Display only: preserve exercise IDs, original names, distinct rack/direction and PR identity.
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
export function exerciseDisplayLabel(name){
 const n=key(name),detail=rackNames.get(n)
 return detail?'Barbell Lunges · '+detail:n==='barbell lunge'||n==='barbell lunges'?'Barbell Lunges':name
}
