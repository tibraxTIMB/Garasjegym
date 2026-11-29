import json,hashlib,sys
from pathlib import Path
root=Path(sys.argv[1]);spec=json.loads(Path("v2/feldtest/builder-coverage.json").read_text())
counts={};errors=[];screens=0;bad=[];missing=[]
for i in range(5):
 d=root/f"builder-coverage-{i}"
 if not (d/"manifest.json").exists():missing.append(i);continue
 m=json.loads((d/"manifest.json").read_text())
 counts.update(m["counts"])
 errors += [x for x in m["results"] if x["status"]=="fail"]
 for c in m["captures"]:
  f=d/c["file"]
  if not f.exists() or hashlib.sha256(f.read_bytes()).hexdigest()!=c["sha256"]:bad.append(c["file"])
  else:screens+=1
  if c["overflow"]:errors.append({"case":c["case"],"feature":c["action"],"error":"horizontal overflow"})
features=spec["features"]+["format:"+x for x in spec["format_labels"]]
matrix={f"PT-{i:02d}":{f:counts.get(f"PT-{i:02d}",{}).get(f,0) for f in features} for i in range(1,11)}
coverage={f:sum(m[f]>=5 for m in matrix.values()) for f in features}
summary={"minimum_per_pt":5,"coverage":coverage,"matrix":matrix,"errors":errors,"verified_screenshots":screens,"bad_images":bad,"missing_shards":missing,"fully_covered_features":sum(v==10 for v in coverage.values()),"features_total":len(features),"scope":"asserted UI actions, not all full format executions"}
Path("builder-coverage-report.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps({**summary,"errors":len(errors),"matrix":"see artifact"},ensure_ascii=False))
if errors or missing or bad or any(n!=10 for n in coverage.values()):sys.exit(1)
