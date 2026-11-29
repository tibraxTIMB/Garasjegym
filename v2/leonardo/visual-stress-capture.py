"""Evidence from actual VOLT browser interactions; never connect to production."""
import hashlib,json,os,runpy,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect,Page
BASE="http://127.0.0.1:4173"
SHARD=int(os.environ["GG_STRESS_SHARD"])
OUT=Path("ui-audit-2500")
OUT.mkdir(exist_ok=False)
rows=[]; seen=set(); pixels=set(); failures=[]; completed=[]
real_screenshot=Page.screenshot
def digest(value):return hashlib.sha256(value).hexdigest()
def capture(page,journey,action):
    # Semantic fingerprint intentionally excludes viewport dimensions, scroll
    # position, clocks and the scenario identifier. Require changed app state.
    state=page.evaluate("""() => {
      const visible=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&!!e.getClientRects().length&&!e.closest('[hidden],[aria-hidden=true]')};
      const norm=s=>(s||'').replace(/\\b\\d{1,2}:\\d{2}:\\d{2}\\b/g,'<clock>').replace(/\\s+/g,' ').trim();
      const root=document.querySelector('#root');
      const text=norm(root?.innerText)||norm(document.body?.innerText);
      const controls=[...document.querySelectorAll('input:not([type=hidden]),textarea,select,button[aria-pressed],ion-button[aria-pressed],[aria-selected],details')].filter(visible).map(e=>[e.tagName,e.getAttribute('aria-label')||e.name||norm(e.innerText),e.value??null,e.checked??null,e.getAttribute('aria-pressed'),e.getAttribute('aria-selected'),e.open??null]);
      return {text,controls};
    }""")
    assert state["text"], "No rendered application content"
    signature=digest(json.dumps(state,ensure_ascii=False,sort_keys=True).encode())
    if signature in seen:return
    image=real_screenshot(page,animations="disabled",full_page=False)
    sha=digest(image)
    if sha in pixels:return
    name=f"s{SHARD}-{len(rows)+1:05d}.png"
    (OUT/name).write_bytes(image)
    seen.add(signature);pixels.add(sha)
    rows.append({"file":name,"semantic_sha256":signature,"image_sha256":sha,"journey":journey,"action":action,"viewport":page.viewport_size,"url":page.url.split(BASE)[-1],"horizontal_overflow":page.evaluate("document.documentElement.scrollWidth>innerWidth+3")})
def click(page,locator,journey,action):
    locator.click()
    capture(page,journey,action)
def fill(page,locator,value,journey,action):
    locator.fill(value)
    expect(locator).to_have_value(value)
    capture(page,journey,action)
def builder(page,i):
    j="wod-builder"
    page.goto(BASE+"/ui-audit.html?scenario=audit-admin&screen=builder-contract")
    wizard=page.locator(".gg-format-wizard")
    wizard.wait_for(timeout=20000)
    click(page,wizard.get_by_role("button",name="Chipper",exact=True),j,"choose Chipper")
    click(page,page.get_by_role("button",name="Utan tidsgrense",exact=True),j,"choose uncapped")
    # Actual varying prescriptions, not screenshot labels or generated overlays.
    title=f"Chipper · {8+i%24} / {10+(i//24)*3} reps · {'styrke' if i%2 else 'uthald'}"
    name=page.get_by_role("textbox",name="WOD-namn",exact=True)
    if name.count() and name.first.is_visible():fill(page,name.first,title,j,"name workout")
    click(page,page.get_by_role("button",name="Bygg økta →",exact=True),j,"build workout")
    click(page,page.get_by_role("button",name="Legg til øving",exact=True).first,j,"open exercise library")
    picker=page.get_by_role("region",name="Vel øvingar til WOD")
    picker.wait_for()
    buttons=picker.locator(".wod-add-button")
    buttons.first.wait_for()
    n=buttons.count()
    assert n>=6,n
    for pos in [i%6,(i//6+1)%6]:
        click(page,buttons.nth(pos),j,"choose catalogue exercise")
    click(page,picker.locator(".wod-library-ok-top"),j,"confirm selected exercises")
    grid=page.get_by_role("region",name="Snøggdosering")
    grid.wait_for()
    dose=grid.locator(".gg-compact-dose-row")
    expect(dose).to_have_count(2)
    # Select the actual primary quantity cell, not a universal Reps button.
    # Labels and persisted level fields are defined by compactDoseRows.js.
    quantity_fields={"Reps":"reps","Syklusar":"reps","Meter":"distanceMeters","Kaloriar":"calories","Sekund":"durationSeconds","Minutt":"durationSeconds"}
    def set_quantity(row,amount):
        candidates=row.locator(".gg-compact-cell")
        labels=candidates.locator("span").all_text_contents()
        matches=[label for label in labels if label in quantity_fields]
        assert len(matches)==1, f"Unexpected quantity fields: {labels}"
        label=matches[0]
        cell=candidates.filter(has=page.get_by_text(label,exact=True))
        expect(cell).to_have_count(1)
        button=cell.get_by_role("button")
        click(page,button,j,"open "+label+" keypad")
        panel=grid.get_by_role("group",name="Snøggdosering · tastaturpanel",exact=True)
        pad=panel.get_by_role("group",name="Numerisk tastatur",exact=True)
        # Distance, duration and reps have different practical magnitudes.
        value=amount*(10 if label=="Meter" else 3 if label=="Sekund" else 1)
        for digit in str(value):pad.get_by_role("button",name=digit,exact=True).click()
        expect(panel.locator(".gg-keypad-value")).to_have_text(str(value))
        capture(page,j,"enter "+label+" prescription")
        click(page,panel.get_by_role("button",name="Lukk tastatur",exact=True),j,"confirm "+label+" prescription")
        expect(button).to_have_text(str(value))
        return (quantity_fields[label],value*60 if label=="Minutt" else value)
    a=8+i%24;b=10+(i//24)*3;c=4+i%9;d=2+i%7
    expected=[(0,"rx",*set_quantity(dose.first,a)),(1,"rx",*set_quantity(dose.last,b))]
    click(page,grid.get_by_role("button",name="Scaled",exact=True),j,"choose Scaled")
    expected.append((0,"scaled",*set_quantity(dose.first,c)))
    click(page,grid.get_by_role("button",name="Alle nivå",exact=True),j,"inspect all dose levels")
    matrix=grid.locator(".gg-leonardo-dose-level")
    expect(matrix).to_have_count(6)
    expected.append((0,"foundation",*set_quantity(matrix.nth(2),d)))
    nav=page.get_by_role("navigation",name="Framdrift i WOD-byggjaren")
    click(page,nav.get_by_role("button",name="Gjennomgang",exact=True),j,"review workout")
    expect(page.get_by_role("region",name="Gjennomgang av WOD")).to_be_visible()
    fill(page,page.get_by_role("textbox",name="WOD-namn",exact=True),title,j,"confirm workout name")
    click(page,page.get_by_role("button",name="Lagra for Testmedlem",exact=True),j,"save isolated plan workout")
    page.wait_for_function("document.querySelector('[data-testid=builder-payload]').textContent.length>0")
    payload=json.loads(page.get_by_test_id("builder-payload").text_content())
    s=payload["timer_settings"]["workout_schema"]
    assert payload["format"]=="Chipper" and len(s["items"])==2
    for index,level,field,value in expected:
        actual=s["items"][index]["levels"][level].get(field)
        assert actual is not None and float(actual)==value, (index,level,field,actual,value)
    capture(page,j,"verified saved workout")
def prep(page,i):
    j="samspel-preparation"
    page.goto(BASE+"/ui-audit.html?scenario=audit-preparation-matrix&screen=preparation-matrix")
    panel=page.get_by_role("region",name="Gjer klar Samspel")
    level=panel.get_by_role("group",name="Felles målnivå")
    click(page,level.get_by_role("button",name=["RX","Scaled","Foundation"][i%3],exact=True),j,"select common prescription")
    for n in range(2,2+i%5):
        panel.get_by_role("checkbox",name=f"Testkunde {n}",exact=True).check()
        capture(page,j,"add participant")
    mine=panel.get_by_role("group",name="Mi dosering",exact=True)
    fill(page,mine.get_by_label("Variant"),["Standard","Lett teknikk","Kontrollert tempo"][i%3],j,"select movement variant")
    click(page,mine.get_by_role("button",name="Vekt i kg",exact=True),j,"choose loaded movement")
    fill(page,mine.get_by_label("kg",exact=True),str(5+i%25),j,"set actual load")
    other=panel.get_by_role("group",name="Testkunde 1",exact=True)
    fill(page,other.get_by_label("Variant"),["Standard","Lett teknikk","Tilpassa"][i%3],j,"set participant variant")
    click(page,other.get_by_role("button",name="Utan ekstra vekt",exact=True),j,"choose bodyweight")
def intake(page,i):
    j="pt-intake"
    page.goto(BASE+"/ui-audit.html?scenario=audit-intake-matrix&screen=pt-intake-matrix")
    form=page.locator("form.pt2-form").filter(has=page.get_by_role("heading",name="Oppstartskartlegging frå PT"))
    form.get_by_role("checkbox",name="Bli sterkare",exact=True).check()
    capture(page,j,"select strength goal")
    form.get_by_role("checkbox",name="Betre kondisjon og uthald",exact=True).check()
    capture(page,j,"select endurance goal")
    goals=form.get_by_role("group",name="Viktigaste mål")
    click(page,goals.get_by_role("button",name=["Bli sterkare","Betre kondisjon og uthald"][i%2],exact=True),j,"prioritize goal")
    click(page,form.get_by_role("group",name="Treningsnivå").get_by_role("button",name="Nybyrjar",exact=True),j,"set experience")
    click(page,form.get_by_role("group",name="Kor ofte trenar du no?").get_by_role("button",name="Sjeldan",exact=True),j,"set current frequency")
    click(page,form.get_by_role("group",name="Treningsdagar per veke").get_by_role("button",name=str(2+i%4),exact=True),j,"set planned weekly frequency")
    goal=["Bli trygg på knebøy","Byggja grunnstyrke","Betre rotempo","Meir uthald"][i%4]
    fill(page,form.locator(".pt2-field").filter(has_text="Kvifor ønskjer du PT?").locator("textarea"),goal,j,"explain goal")
    fill(page,form.locator(".pt2-field").filter(has_text="Kva forventar du av PT-en?").locator("textarea"),["Teknikkrettleiing","Treningsplan","Tilpassa belastning"][i%3],j,"explain expectations")
    form.evaluate("(f)=>{f.requestSubmit();f.requestSubmit()}")
    expect(page.get_by_text("Innmeldinga er sendt til PT-studioet.",exact=True)).to_be_visible()
    assert len(page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.intake.rows')||'[]')"))==1
    capture(page,j,"confirmed isolated intake submission")
def run_existing():
    # Use actual screenshots from already-proven browser journeys at their
    # explicit checkpoints, not repeated captures of a static page.
    def screenshot(self,*args,**kwargs):
        result=real_screenshot(self,*args,**kwargs)
        if kwargs.get("path") and "failure" not in str(kwargs["path"]):
            capture(self,"existing-browser-journey",Path(str(kwargs["path"])).stem)
        return result
    Page.screenshot=screenshot
    try:
        for script in ["responsive-audit","freiwerk-250-browser-test","synchron-two-device-browser-test","paired-emom-browser-test","shared-chipper-browser-test","session-composer-browser-test","library-entry-browser-test"]:
            try:runpy.run_path("scripts/"+script+".py",run_name="__main__")
            except (Exception,SystemExit) as e:
                if not isinstance(e,SystemExit) or e.code not in (0,None):failures.append({"journey":script,"error":str(e)[:1500]})
    finally:Page.screenshot=real_screenshot
try:
    if SHARD==0:run_existing()
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        sizes=[(360,800),(390,844),(844,390),(800,1280)]
        for fn,count in [(builder,48),(prep,16),(intake,16)]:
            for offset in range(count):
                i=SHARD*count+offset
                w,h=sizes[(offset+SHARD)%len(sizes)]
                ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,locale="nn-NO",timezone_id="Europe/Oslo",reduced_motion="reduce")
                ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
                page=ctx.new_page();page.set_default_timeout(10000);errors=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                try:
                    fn(page,i)
                    assert not errors,errors
                    completed.append({"journey":fn.__name__,"case":i})
                except Exception as e:
                    failures.append({"journey":fn.__name__,"case":i,"error":str(e)[:1500]})
                    print("FAIL",fn.__name__,i,str(e)[:1000],flush=True)
                finally:ctx.close()
                print("CAPTURES",SHARD,fn.__name__,i,len(rows),flush=True)
        browser.close()
finally:
    (OUT/"manifest.json").write_text(json.dumps({"shard":SHARD,"captures":rows,"completed":completed,"failures":failures},ensure_ascii=False,indent=2))
print(f"SHARD {SHARD}: {len(rows)} unique captures; {len(completed)} completed cases; {len(failures)} failures")
sys.exit(bool(failures))
