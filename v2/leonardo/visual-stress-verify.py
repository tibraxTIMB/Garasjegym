import hashlib,json,sys
from pathlib import Path
root=Path(sys.argv[1]); seen=set(); pixels=set(); unique=[]; failures=[]; completed=[]; manifests=list(root.rglob("manifest.json"))
assert len(manifests)==6, f"Missing shards: {len(manifests)}/6"
assert {json.loads(p.read_text())["shard"] for p in manifests}==set(range(6))
for p in manifests:
    m=json.loads(p.read_text())
    failures.extend(m["failures"]); completed.extend(m["completed"])
    for r in m["captures"]:
        f=p.parent/r["file"]
        assert f.is_file(),f
        assert hashlib.sha256(f.read_bytes()).hexdigest()==r["image_sha256"],f
        if r["semantic_sha256"] in seen or r["image_sha256"] in pixels:continue
        seen.add(r["semantic_sha256"]); pixels.add(r["image_sha256"]); unique.append({**r,"artifact_path":str(f.relative_to(root))})
report={"unique":len(unique),"completed_cases":len(completed),"failures":failures,"overflow_findings":[r for r in unique if r["horizontal_overflow"]],"captures":unique}
Path("visual-stress-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print("VERIFIED UNIQUE SCREENSHOTS:",len(unique),"completed cases:",len(completed),"failures:",len(failures),"overflow findings:",len(report["overflow_findings"]))
assert len(completed)==480 and not failures and len(unique)>=2500, "Coverage or functional gate failed"
assert not report["overflow_findings"],"Horizontal overflow requires review"
