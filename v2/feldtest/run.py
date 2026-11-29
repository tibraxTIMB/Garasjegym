"""FELDTEST 42: accelerated, synthetic role-labelled browser workload.
Fixture backend is not 60 authenticated accounts or a persistent production database.
Each case has a fresh browser context, actual component interactions and explicit assertions.
"""
import json,os,hashlib,traceback,runpy
from datetime import datetime,timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
SHARD=int(os.environ["FELDTEST_SHARD"])
OUT=Path("feldtest-results")
OUT.mkdir(exist_ok=True)
roster=json.loads(Path("feldtest/roster.json").read_text())
results=[]; captures=[]; evidence=None
def capture(page,journey,action):
    expect(page.locator("body")).not_to_be_empty()
    image=page.screenshot(animations="disabled",full_page=False)
    name=f"{evidence['id']}-{len(captures):05d}.png"
    (OUT/name).write_bytes(image)
    captures.append({"file":name,"case":evidence["id"],"pt":evidence["pt"],"week":evidence["week"],"client":evidence.get("client"),"journey":journey,"action":action,"sha256":hashlib.sha256(image).hexdigest(),"viewport":page.viewport_size,"overflow":page.evaluate("document.documentElement.scrollWidth>innerWidth+3")})
def click(page,locator,journey,action):
    locator.click()
    capture(page,journey,action)
def fill(page,locator,value,journey,action):
    locator.fill(value)
    expect(locator).to_have_value(value)
    capture(page,journey,action)
def builder(page,i,case):
    j="wod-builder"
    page.goto(BASE+"/ui-audit.html?scenario=audit-admin&screen=builder-contract")
    wizard=page.locator(".gg-format-wizard")
    wizard.wait_for(timeout=20000)
    click(page,wizard.get_by_role("button",name="Chipper",exact=True),j,"choose Chipper")
    click(page,page.get_by_role("button",name="Utan tidsgrense",exact=True),j,"choose uncapped")
    # Actual varying prescriptions, not screenshot labels or generated overlays.
    title=case["pt"]+" · "+case["focus"]+" · V"+str(case["week"])+" · Chipper"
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
    return {"verified_payload":payload}
def prep(page,i,case):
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
def intake(page,i,case):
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
    goal=case["goal"]
    fill(page,form.locator(".pt2-field").filter(has_text="Kvifor ønskjer du PT?").locator("textarea"),goal,j,"explain goal")
    fill(page,form.locator(".pt2-field").filter(has_text="Kva forventar du av PT-en?").locator("textarea"),case["wish"],j,"explain expectations")
    form.evaluate("(f)=>{f.requestSubmit();f.requestSubmit()}")
    expect(page.get_by_text("Innmeldinga er sendt til PT-studioet.",exact=True)).to_be_visible()
    assert len(page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.intake.rows')||'[]')"))==1
    capture(page,j,"confirmed isolated intake submission")
    return {"verified_payload":page.evaluate("JSON.parse(sessionStorage.getItem(\'gg.audit.intake.rows\')||\'[]\')")[0]}

def goto(page,screen,scenario="audit-admin"):
    page.goto(BASE+"/ui-audit.html?scenario="+scenario+"&screen="+screen)
    page.locator("#root > *").first.wait_for(timeout=20000)
def format_probe(page,i,case):
    goto(page,"builder-contract")
    wizard=page.locator(".gg-format-wizard")
    wizard.wait_for()
    label=case["format"]
    target=wizard.get_by_role("button").filter(has=page.get_by_text(label,exact=True))
    if not target.count() or not target.first.is_visible():
        more=wizard.get_by_text("Fleire WOD-format",exact=True)
        if more.count() and more.is_visible():more.click()
        target=wizard.get_by_role("button",name=label,exact=True)
    if target.count()!=1:target=wizard.get_by_role("button",name=label,exact=True)
    click(page,target,"format","select "+label)
    # A selection probe is not a saved or executed format.
    return {"scope":"format selection only","format":label}
def group_create(page,i,case):
    goto(page,"feldtest-group")
    click(page,page.get_by_role("button",name="Ny time",exact=True),"group","open actual class wizard")
    name=case["pt"]+" · V"+str(case["week"])+" · "+case["focus"]
    form=page.locator("form.booking-create.class-wizard")
    expect(form).to_have_count(1)
    fill(page,form.get_by_label("Namn på timen"),name,"group","enter class title")
    when=(datetime.now()+timedelta(days=case["week"])).strftime("%Y-%m-%dT17:30")
    form.get_by_label("Dato og tid",exact=True).fill(when)
    form.get_by_label("Maks deltakarar").fill(str(5+i%4))
    form.get_by_role("button",name="Neste steg →").click()
    expect(page.get_by_text("Program og WOD-ar",exact=True)).to_be_visible()
    picker=form.locator(".wod-picker")
    picker.locator(".wod-picker-option").first.click()
    picker.get_by_role("button",name="Bruk val (1)",exact=True).click()
    capture(page,"group","selected programme")
    form.get_by_role("button",name="Neste steg →").click()
    page.get_by_label("Hovuddel / gjennomføring").fill(case["focus"]+" · individuell skalering")
    page.get_by_label("Interne instruktørnotat").fill("Syntetisk test: "+case["pt"]+"; kontroll av flyt og utstyr")
    page.get_by_role("button",name="Neste steg →").click()
    expect(form.get_by_role("heading",name=name,exact=True)).to_be_visible()
    expect(page.get_by_text("Timen er oppretta og publisert.",exact=True)).to_have_count(0)
    expect(page.get_by_role("button",name="Opne detaljar for "+name,exact=True)).to_have_count(0)
    capture(page,"group","review class instructions; no premature publish")
    form.get_by_role("button",name="Opprett og publiser",exact=True).click()
    expect(page.get_by_text("Timen er oppretta og publisert.",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Opne detaljar for "+name,exact=True)).to_be_visible()
    capture(page,"group","verified class created in fixture")
    return {"scope":"published and reloaded in isolated fixture"}
def own_training(page,i,case):
    page.goto(BASE+"/video-demo.html?scenario=home")
    click(page,page.get_by_role("button",name="Fri trening",exact=False),"training","open own training")
    start=page.get_by_role("button",name="Start no",exact=True)
    start.wait_for(timeout=15000)
    start.click()
    pause=page.get_by_role("button",name="Pause",exact=True)
    expect(pause).to_be_visible(timeout=10000)
    capture(page,"training","running timer")
    page.wait_for_timeout(1200)
    pause.click()
    expect(page.get_by_role("button",name="Hald fram",exact=True)).to_be_visible()
    capture(page,"training","paused timer")
    return {"scope":"own timer start/pause; no physiological work or result claimed"}
def muscle(page,i,case):
    goto(page,"card","audit-member")
    click(page,page.get_by_role("button",name="Muskelkart",exact=True),"anatomy","open muscle tab")
    click(page,page.get_by_role("button",name="Øvingsval",exact=True),"anatomy","open catalogue focus")
    group=page.get_by_role("group",name="Vel fokusområde")
    group.wait_for(timeout=15000)
    options=group.get_by_role("button")
    assert options.count()==20,options.count()
    click(page,options.nth(i%20),"anatomy","choose anatomical region")
    role=page.get_by_role("group",name="Anatomisk rolle")
    click(page,role.get_by_role("button").nth(i%3),"anatomy","filter role")
def card_review(page,i,case):
    goto(page,"card","audit-member")
    for tab in ["Dosering","Historikk","Økt"]:
        click(page,page.get_by_role("button",name=tab,exact=True),"card","review "+tab)
def plan_review(page,i,case):
    goto(page,"pt","audit-pt-plan")
    expect(page.locator("body")).to_contain_text("Plan")
    capture(page,"plan","open PT plan workspace")
    return {"scope":"plan workspace rendering only"}
def booking(page,i,case):
    page.goto(BASE+"/video-demo.html?scenario=feldtest-booking")
    nav=page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Timeplan",exact=True)
    page.get_by_role("button",name="Gruppetimar",exact=False).wait_for()
    if nav.is_visible():
        click(page,nav,"booking","open mobile timetable")
    else:
        click(page,page.get_by_role("button",name="Gruppetimar",exact=False),"booking","open visible desktop home timetable")
    expect(page.get_by_role("heading",name="Gruppetimar",exact=True)).to_be_visible()
    card=page.get_by_role("button",name="Opne detaljar for Garasjesirkel (døme)",exact=True)
    click(page,card,"booking","inspect class details")
    dialog=page.get_by_role("dialog",name="Detaljar om gruppetime")
    expect(dialog).to_be_visible()
    dialog.get_by_role("button",name="Lukk",exact=True).click()
    card.get_by_role("button",name="Meld på",exact=True).click()
    expect(card.get_by_role("button",name="Avmeld",exact=True)).to_be_visible()
    capture(page,"booking","confirmed fixture booking")
    return {"scope":"booking stored and reloaded in isolated fixture"}
def music(page,i,case):
    page.goto(BASE+"/video-demo.html?scenario=home")
    page.get_by_role("button",name="Fri trening",exact=False).click()
    expect(page.get_by_text("Spotify",exact=True)).to_be_visible(timeout=15000)
    capture(page,"music","inspect isolated Spotify control")
    return {"scope":"music UI only; external playback and OAuth intentionally blocked"}
def appointment(page,i,case):
    goto(page,"library-entry","audit-library-entry")
    page.get_by_role("button",name="Opna WOD-kort: Stålsnakke · 12 min",exact=True).click()
    page.get_by_role("button",name="Planlegg",exact=True).click()
    dialog=page.get_by_role("dialog",name="Planlegg trening",exact=True)
    dialog.get_by_role("group",name="Kven trenar du med?").get_by_role("button").first.click()
    dialog.get_by_label("Dato",exact=True).fill((datetime.now()+timedelta(days=case["week"]+2)).date().isoformat())
    dialog.get_by_label("Klokkeslett",exact=True).fill("17:30")
    dialog.get_by_role("button",name="Opprett PT-avtale").click()
    expect(dialog.get_by_role("alert")).to_contain_text("Isolert kvitteringsfeil")
    capture(page,"appointment","uncertain save receipt")
    rows=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.library.appointments'))")
    dialog.get_by_role("button",name="Kontroller same avtale").click()
    expect(dialog).to_have_count(0)
    assert len(rows)==1 and page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.library.appointments'))")==rows
    return {"verified_payload":rows[0]}
def library_probe(page,i,case):
    goto(page,"builder-contract")
    page.locator(".gg-format-wizard").get_by_role("button",name="Chipper",exact=True).click()
    page.get_by_role("button",name="Utan tidsgrense",exact=True).click()
    page.get_by_role("button",name="Bygg økta →",exact=True).click()
    page.get_by_role("button",name="Legg til øving",exact=True).first.click()
    picker=page.get_by_role("region",name="Vel øvingar til WOD")
    buttons=picker.locator(".wod-add-button")
    buttons.first.wait_for()
    labels=buttons.all_text_contents()
    capture(page,"library","exercise picker")
    click(page,buttons.nth(i%len(labels)),"library","select exercise")
    return {"scope":"visible fixture catalogue choices; not every live exercise executed","visible_labels":labels}
handlers={f.__name__:f for f in [builder,prep,intake,format_probe,group_create,own_training,muscle,card_review,plan_review,booking,music,appointment,library_probe]}
formats=["AMRAP","For Time","Chipper","Couplet","Triplet","Ladder","Death By","Stasjon","EMOM","Intervall","Tabata","Ro-intervall","Styrke","Superset","Complex","Eigen økt","Samansett økt"]
client_journeys=["prep","muscle","card_review","plan_review","booking","appointment","music","library_probe","own_training","format_probe"]
cases=[]
for pidx,p in enumerate(roster):
    if pidx//2!=SHARD:continue
    def add(task,week,client=None,**extra):
        c={"id":p["id"]+"-"+str(len(cases)+1).zfill(3),"pt":p["id"]+" "+p["name"],"focus":p["focus"],"week":week,"task":task,**extra}
        if client:c.update(client=client["id"],goal=client["goal"],wish=client["wish"],days=client["days"])
        cases.append(c)
    for c in p["clients"]:add("intake",1,c)
    for week in range(1,7):
        add("builder",week)
        add("group_create",week)
        add("own_training",week)
        for j,c in enumerate(p["clients"]):
            task=client_journeys[(pidx*3+j+week-1)%len(client_journeys)]
            add(task,week,c,format=formats[(pidx*6+week+j)%len(formats)])
        add("format_probe",week,format=formats[(pidx*6+week-1)%len(formats)])
        add("music",week)
(OUT/"planned.json").write_text(json.dumps(cases,ensure_ascii=False,indent=2))
sizes=[(360,800),(390,844),(844,390),(800,1280),(1440,900)]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for i,case in enumerate(cases):
        evidence=case
        w,h=sizes[(i+SHARD)%len(sizes)]
        # Each case is isolated, not a claim that fixture state persists across simulated weeks.
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,locale="nn-NO",timezone_id="Europe/Oslo",reduced_motion="reduce")
        blocked=[]
        def route(r):
            if r.request.url.startswith(BASE+"/"):r.continue_()
            else:blocked.append(r.request.url.split("?")[0]);r.abort()
        ctx.route("**/*",route)
        page=ctx.new_page();page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        start=len(captures);entry={**case,"status":"not_run"}
        try:
            result=handlers[case["task"]](page,i+SHARD*100,case) or {}
            assert not errors,errors
            assert not any(c["overflow"] for c in captures[start:]),"horizontal overflow"
            entry.update(status="pass",observed=result,note="Automatisert kontroll bestått for det avgrensa scenarioet.")
        except Exception as e:
            entry.update(status="fail",error=str(e)[:1800],note="Krev reproduksjon; kan vera appfeil, testfeil eller fixture-avgrensing.")
            try:capture(page,case["task"],"failure checkpoint")
            except Exception:pass
        finally:
            entry.update(screenshots=[c["file"] for c in captures[start:]],blocked_external_requests=len(blocked),page_errors=errors)
            results.append(entry);ctx.close()
            (OUT/"manifest.json").write_text(json.dumps({"shard":SHARD,"planned":len(cases),"results":results,"captures":captures},ensure_ascii=False,indent=2))
        print(case["id"],case["task"],entry["status"],flush=True)
    browser.close()
print("FELDTEST",SHARD,len(results),"cases",sum(r["status"]=="pass" for r in results),"passed",len(captures),"screenshots",flush=True)
