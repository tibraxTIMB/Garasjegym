"""Assemble auditable, illustrated evaluation from actual runner manifests."""
import json,hashlib,html,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); out=Path("feldtest-report");out.mkdir(exist_ok=True)
allrows=[];images=[];bad=[];plans=[];missing=[]
for shard in range(5):
 d=root/f"feldtest-shard-{shard}"
 if not (d/"manifest.json").exists():missing.append(shard);continue
 m=json.loads((d/"manifest.json").read_text());allrows+=m["results"];plans.append(m["planned"])
 for c in m["captures"]:
  f=d/c["file"]
  if not f.exists() or hashlib.sha256(f.read_bytes()).hexdigest()!=c["sha256"]:bad.append(c["file"]);continue
  images.append({**c,"path":str(f.resolve())})
e=html.escape
counts=collections.Counter(r["status"] for r in allrows);topics=collections.defaultdict(collections.Counter)
for r in allrows:topics[r["task"]][r["status"]]+=1
unique=len({c["sha256"] for c in images})
roster=json.loads(Path("v2/feldtest/roster.json").read_text())
summary={"planned":650,"executed":len(allrows),"status":dict(counts),"screenshots":len(images),"unique_png":unique,"missing_shards":missing,"bad_images":bad,"topics":{k:dict(v) for k,v in topics.items()},"scope":"synthetic fixture journeys; no real auth, persistent six-week data or Spotify playback"}
(out/"summary.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2))
(out/"cases.json").write_text(json.dumps(allrows,ensure_ascii=False,indent=2))
import base64
bycase=collections.defaultdict(list)
for c in images:bycase[c["case"]].append(c)
parts=["<!doctype html><html lang='nn'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>FELDTEST 42 – evalueringsrapport</title><style>body{background:#101619;color:#e9efee;font:16px system-ui;max-width:1000px;margin:auto;padding:20px}h1,h2{color:#e4c18a}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #52625f;text-align:left;padding:8px}figure{margin:12px 0}img{max-width:100%;max-height:640px;border:1px solid #52625f}details{padding:8px;border-bottom:1px solid #52625f}small{color:#b5c1bf}.fail{color:#ff9c9c}</style><h1>STURMKOPF LEO · FELDTEST 42</h1><p>Automatisert, akselerert seksvekers fixture-simulering. PT- og kundenamn er syntetiske scenarioidentitetar, ikkje autentiserte brukarar. Kvar nettlesarreise er isolert; ikkje eit vedvarande fleirbrukarsystem. Rapporten dokumenterer faktiske UI-handlingar og kontrollar, ikkje fysisk trening eller menneskelege tilbakemeldingar.</p>"]
parts.append(f"<h2>Resultat</h2><p>{len(allrows)} / 650 planlagde scenario · {counts['pass']} bestått · {counts['fail']} feil · {len(images)} verifiserte bilete ({unique} ulike PNG-hashar). Manglande grupper: {e(str(missing))}. Ugyldige bilete: {len(bad)}.</p>")
parts.append("<h2>Dekning</h2><table><tr><th>Område</th><th>Bestått</th><th>Feil</th></tr>"+''.join(f"<tr><td>{e(k)}</td><td>{v['pass']}</td><td>{v['fail']}</td></tr>" for k,v in sorted(topics.items()))+"</table><p>Formatval er ikkje full formatgjennomføring. Gruppetimeoppretting og booking blir kontrollert mot den isolerte fixture-basen, ikkje ein ekte database. Musikk er UI-kontroll, ikkje avspeling. Ikkje alle øvingar eller funksjonar er fullstendig testa. Sjå kvart scenario for avgrensingar.</p>")
parts.append("<h2>PT-profilar og kundemål</h2>")
for p in roster:parts.append(f"<details><summary>{e(p['id']+' '+p['name']+' – '+p['focus'])}</summary><ul>"+''.join(f"<li>{e(c['id']+' · '+c['goal']+' · '+c['wish'])}</li>" for c in p['clients'])+"</ul></details>")
def figure(c):
 data=base64.b64encode(Path(c["path"]).read_bytes()).decode()
 return f"<figure><img loading='lazy' src='data:image/png;base64,{data}' alt='{e(c['action'])}'><figcaption>{e(c['pt'])} · veke {c['week']} · {e(c['action'])} · {e(str(c['viewport']))}</figcaption></figure>"
parts.append("<h2>Skjermbilete frå faktiske kontrollar</h2>")
for task in sorted(topics):
 row=next((r for r in allrows if r["task"]==task and r["status"]=="pass" and bycase[r["id"]]),None)
 if row:parts.append("<h3>"+e(task)+"</h3>"+figure(bycase[row["id"]][-1]))
parts.append("<h2>Avvik og dokumenterte notat</h2>")
# representative failure image per task; all raw screenshots included in shard artifacts
seen=set()
for r in allrows:
 if r["status"]!="fail":continue
 parts.append(f"<details><summary class='fail'>{e(r['id']+' · '+r['task']+' · '+r['pt'])} · veke {r['week']}</summary><p>{e(r['note'])}</p><pre style='white-space:pre-wrap'>{e(r.get('error',''))}</pre>")
 if r["task"] not in seen and bycase[r["id"]]:parts.append(figure(bycase[r["id"]][-1]));seen.add(r["task"])
 parts.append("</details>")
parts.append("<h2>Vekelogg</h2>")
for week in range(1,7):
 parts.append(f"<h3>Veke {week}</h3>")
 for r in allrows:
  if r["week"]==week:parts.append(f"<details><summary>{e(r['id']+' · '+r['task']+' · '+r['status'])}</summary><p>{e(r.get('goal',r['focus']))} · {e(r['note'])}</p><small>{e(str(r.get('observed',{}).get('scope','')))} · {len(r['screenshots'])} bilete</small></details>")
parts.append("<h2>Godkjenningsvilkår</h2><p>Feil må reproduserast og rettast. Manglande full dekning, faktisk autentisering, vedvarande data, eksterne tenester og menneskeleg bruksvurdering er eigne testbehov. Ingen produksjonsgodkjenning følgjer automatisk av denne rapporten.</p></html>")
(out/"FELDTEST-42.html").write_text("".join(parts),encoding="utf-8")
print(json.dumps(summary,ensure_ascii=False))
if len(allrows)!=650 or counts["fail"] or missing or bad:sys.exit(1)
