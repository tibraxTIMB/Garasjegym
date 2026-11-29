"""P2: compare direct format choices and compact prototype on real builder.
No human preference is inferred from automated tap counts."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
out=Path("leo-p2-evidence");out.mkdir(exist_ok=True)
primary={"AMRAP","For Time","Chipper","EMOM","Intervall","Styrke","Eigen økt","Samansett økt"}
spec=json.loads(Path("feldtest/builder-coverage.json").read_text())
rows=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(360,800),(390,844),(844,390),(800,1280)]:
  for compact in [False,True]:
   for name in spec["format_labels"]:
    ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    page=ctx.new_page();page.goto(BASE+"/ui-audit.html?scenario=audit-admin&screen=builder-contract"+("&formatLayout=compact" if compact else ""))
    group=page.get_by_role("group",name="Vel format",exact=True)
    expect(group.get_by_role("button")).to_have_count(8 if compact else 17)
    clicks=0
    if compact and name not in primary:
     page.get_by_role("button",name="Vis alle format · 17",exact=True).click();clicks+=1
     expect(group.get_by_role("button")).to_have_count(17)
    target=group.get_by_role("button",name=name,exact=True);target.click();clicks+=1
    expect(target).to_have_attribute("aria-pressed","true")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
    rows.append({"viewport":[w,h],"variant":"compact" if compact else "existing","format":name,"clicks":clicks,"verified_selection":True})
    if name in ["AMRAP","Death By"]:page.screenshot(path=str(out/f"{w}x{h}-{compact}-{name}.png"))
    ctx.close()
 browser.close()
(out/"comparison.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2))
print("P2 verified",len(rows),"format choices; prototype is not the production default")
