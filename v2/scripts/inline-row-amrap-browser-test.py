"""Exercise the actual mobile builder and result UI; no production network."""
import os
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:"+os.environ.get("EMOM_AUDIT_PORT","4173")
DRAFT='garasjegym.workout-draft.v1.demo-member'
def button(scope,name):return scope.get_by_role("button",name=name,exact=True)
def exercise(page,name):
    button(page,"Legg til øving").tap()
    picker=page.get_by_role("region",name="Vel øvingar til WOD")
    picker.get_by_role("searchbox").fill(name)
    picker.get_by_role("searchbox").press("Enter")
    add=picker.locator(".wod-exercise-card").filter(has=page.get_by_text(name,exact=True)).locator(".wod-add-button")
    expect(add).to_be_visible()
    add.tap()
    picker.locator(".wod-library-ok-top").tap()
def run(page):
    page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder&inline-row=1",wait_until="domcontentloaded")
    page.get_by_placeholder("Namn på WOD",exact=True).fill("Kapasitet – roing")
    button(page,"AMRAP").tap()
    button(page,"AMRAP-tid · endra tid").tap()
    button(page.get_by_role("group",name="Hurtigval i min"),"4").tap()
    button(page,"Bygg økta →").tap()
    exercise(page,"Front Squat")
    button(page,"Legg til treningsdel").tap()
    button(page.get_by_role("dialog",name="Legg til treningsdel"),"AMRAP").tap()
    expect(page.get_by_role("dialog")).to_have_count(0)
    timeline=page.get_by_role("navigation",name="Delar i WOD-en")
    expect(button(timeline,"Del B · AMRAP")).to_have_attribute("aria-pressed","true")
    part=page.get_by_role("region",name="Oppsett for aktiv del")
    expect(part.get_by_text("Resultat: automatisk etter formatet")).to_be_visible()
    button(part,"4 min").tap()
    exercise(page,"Row")
    expect(page.get_by_text("500 m",exact=True)).to_have_count(0)
    goal=button(part,"Maks meter på klokka")
    expect(goal).to_be_enabled()
    goal.tap()
    expect(goal).to_have_attribute("aria-pressed","true")
    expect(part.get_by_text("Resultat: Total distanse")).to_be_visible()
    part.get_by_label("Øktlengd (min)",exact=True).fill("5")
    expect(goal).to_have_attribute("aria-pressed","true")
    button(part,"4 min").tap()
    part.get_by_text("Instruksjon (valfritt)",exact=True).tap()
    part.get_by_label("Instruksjon for aktiv del").fill("Ro maksimalt tal meter på fire minutt.")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    button(page,"Gjennomgang →").tap()
    expect(page.get_by_role("heading",name="Del B · AMRAP · 4:00",exact=True)).to_be_visible()
    button(page,"Lagra kladd").tap()
    expect(page.get_by_role("status").filter(has_text="WOD lagra i det interne biblioteket")).to_be_visible()
    source=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.inline-row'))")
    schema=source["timer_settings"]["workout_schema"]
    b=schema["composite_blocks"][1]
    assert b["minutes"]=="4" and b["duration_seconds"]==240,b
    assert b["scoreMode"]=="distance" and b["instruction"]=="Ro maksimalt tal meter på fire minutt.",b
    row=next(x for x in schema["items"] if x["block_id"]==b["id"])
    assert row["row_unit"]=="s" and row["row_value"]==240 and row["work_seconds"]==240 and row["meters"] is None,row
    for dose in row["levels"].values(): assert dose["durationSeconds"]=="240" and not dose["distanceMeters"],dose
    assert "500" not in source["movements"]

    actual=[{**x,"key":x["exercise_name"],"rowValue":"","rowUnit":"m","uses_load":False,"uses_height":False,"sets":[]} for x in schema["items"]]
    draft=dict(version=1,memberId='demo-member',mode='active',saveToken='10000000-0000-4000-8000-000000000008',
      source=source,items=actual,title=source["name"],format=source["format"],sessionPrepared=True,finishOpen=True,resultSummary=True,
      timerSnapshot=dict(elapsed=480,block_summary=[dict(id=x["id"],title=x["title"],format=x["format"],elapsed=240,completed=True,roundsCompleted=0,extra_reps=0) for x in schema["composite_blocks"]]))
    page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[DRAFT,draft])
    page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training",wait_until="domcontentloaded")
    primary=page.get_by_role("region",name="Programmerte hovudresultat")
    expect(primary.get_by_label("Total distanse (m)",exact=True)).to_be_visible()
    expect(primary.get_by_label("Total distanse (m)",exact=True)).to_have_value("")
    expect(primary.get_by_text("Del B",exact=True)).to_be_visible()
    field=primary.get_by_label("Total distanse (m)",exact=True)
    field.fill("917")
    button(page,"Lagre økt").tap()
    saved=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]')")
    assert len(saved)==1,saved
    result=saved[0]["payload"]["result_data"]
    score=next(x for x in result["block_primary_results"] if x["block_id"]==b["id"])
    assert score["value"]==917 and score["unit"]=="m",score


def extracted_copy(page):
    page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder",wait_until="domcontentloaded")
    page.get_by_placeholder("Namn på WOD",exact=True).fill("Fire gonger fire")
    button(page,"AMRAP").tap()
    button(page,"AMRAP-tid · endra tid").tap()
    button(page.get_by_role("group",name="Hurtigval i min"),"4").tap()
    button(page,"Bygg økta →").tap()
    exercise(page,"Front Squat")
    for movement in ("Row","Power Clean","Dumbbell Hang Clean"):
        button(page,"Legg til treningsdel").tap()
        button(page.get_by_role("dialog",name="Legg til treningsdel"),"AMRAP").tap()
        part=page.get_by_role("region",name="Oppsett for aktiv del")
        button(part,"4 min").tap()
        exercise(page,movement)
        if movement=="Row":button(part,"Maks meter på klokka").tap()
    button(page,"Gjennomgang →").tap()
    panel=page.locator("details").filter(has=page.get_by_text("Lagra øktdelar som eigne WOD-ar",exact=True))
    panel.locator("summary").tap()
    button(panel,"Vel alle").tap()
    button(panel,"Lagra valde privat").tap()
    expect(page.get_by_role("status").filter(has_text="4 private WOD-kopiar lagra.")).to_be_visible()
    copies=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))[0]")
    assert len(copies)==4
    assert all(copy["timer_settings"]["duration_seconds"]==240 for copy in copies)
    for i in [0,2,3]:
        schema=copies[i]["timer_settings"]["workout_schema"]
        assert schema["wod_engine"]["scoring"]["type"]=="rounds_reps" and not schema.get("row_amrap_max_distance")
    src=copies[1]
    def settings(wod):return wod["timer_settings"]["workout_schema"]
    assert settings(src)["row_amrap_max_distance"]
    assert settings(src)["wod_engine"]["scoring"]["type"]=="distance"
    edit_url=BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder&edit-copy="+src["id"]
    page.goto(edit_url,wait_until="domcontentloaded")
    editor=page.get_by_role("region",name="Direkte WOD-redigering")
    button(editor,"WOD-innstillingar").tap()
    edit=page.get_by_role("dialog",name="Mål og instruksjon")
    edit.get_by_label("Namn",exact=True).fill("Roing · etter redigering")
    button(edit,"Ferdig").tap()
    button(editor,"Lagre endringar").tap()
    page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))[0][1].name==='Roing · etter redigering'")
    src=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))[0][1]")
    assert src["id"]==copies[1]["id"] and settings(src)["duration_seconds"]==240 and settings(src)["wod_engine"]["scoring"]["type"]=="distance"
    assert settings(src)["items"][0]["row_value"]==240 and settings(src)["items"][0]["meters"] is None
    item={**settings(src)["items"][0],"key":"row","rowValue":"","rowUnit":"m","uses_load":False,"uses_height":False,"sets":[]}
    draft=dict(version=1,memberId='demo-member',mode='active',saveToken='10000000-0000-4000-8000-000000000009',
      source=src,items=[item],title=src["name"],format='AMRAP',sessionPrepared=True,finishOpen=True,resultSummary=False,
      timerSnapshot=dict(elapsed=240,roundsCompleted=5,phase='FERDIG'))
    page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[DRAFT,draft])
    page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training",wait_until="domcontentloaded")
    field=page.get_by_label("Total distanse (m)",exact=True)
    expect(field).to_have_count(1)
    expect(field).to_have_value("")
    expect(page.get_by_label("Fullførte rundar",exact=True)).to_have_count(0)
    field.fill("917")
    button(page,"Lagre økt").tap()
    page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===1")
    payload=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes'))[0].payload")
    assert payload["score_distance"]==917 and payload["score_unit"]=="m" and payload["score_rounds"] is None and payload["score_reps"] is None,payload
    assert payload["source_wod_id"]==src["id"]

    normal=copies[0]
    normal_item={**settings(normal)["items"][0],"key":"squat","rowValue":"","uses_load":False,"uses_height":False,"sets":[]}
    normal_draft={**draft,"saveToken":"10000000-0000-4000-8000-000000000010","source":normal,"items":[normal_item],"title":normal["name"]}
    page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[DRAFT,normal_draft])
    page.reload(wait_until="domcontentloaded")
    rounds=page.get_by_label("Fullførte rundar",exact=True)
    expect(rounds).to_be_visible()
    expect(page.get_by_label("Total distanse (m)",exact=True)).to_have_count(0)
    rounds.fill("3")
    page.get_by_label("Ekstra reps",exact=True).fill("2")
    button(page,"Lagre økt").tap()
    page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===2")
    payload=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes'))[1].payload")
    assert payload["score_rounds"]==3 and payload["score_reps"]==2 and payload["score_distance"] is None and payload["score_unit"] is None,payload


def legacy(page):
    url=BASE+"/ui-audit.html?scenario=audit-direct-edit&screen=direct-edit&legacy-row=1"
    page.goto(url,wait_until="domcontentloaded")
    def edit():
        card=page.get_by_role("dialog",name="WOD-kort: Testøkt med gammal 500 meter")
        button(card,"Rediger WOD").tap()
        return page.get_by_role("region",name="Direkte WOD-redigering")
    editor=edit()
    row=button(editor,"Dosering · Row")
    expect(row).to_have_text("500 m")
    row.tap()
    panel=page.get_by_role("dialog",name="Row",exact=True)
    expect(panel.get_by_label("Meter",exact=True)).to_have_value("500")
    button(panel,"Maks meter på klokka").tap()
    expect(panel.get_by_label("Sekund",exact=True)).to_have_value("240")
    expect(panel.get_by_text("Resultat: Total distanse",exact=True)).to_be_visible()
    button(panel,"Ferdig").tap()
    expect(row).to_have_text("4:00")
    expect(editor.get_by_text("500 m",exact=True)).to_have_count(0)
    button(editor,"Lagre endringar").tap()
    page.wait_for_function("sessionStorage.getItem('gg.audit.legacy-row')!==null")
    saved=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.legacy-row'))")
    assert saved["id"]=="audit-direct-edit",saved
    schema=saved["timer_settings"]["workout_schema"]
    assert schema["composite_blocks"][1]["scoreMode"]=="distance" and schema["composite_blocks"][1]["duration_seconds"]==240
    dose=next(x for x in schema["items"] if x["exercise_name"]=="Row")
    assert dose["row_unit"]=="s" and dose["row_value"]==240 and dose["meters"] is None and "500" not in saved["movements"]
    assert all(not x["distanceMeters"] for x in dose["levels"].values()),dose
    page.reload(wait_until="domcontentloaded")
    editor=edit()
    row=button(editor,"Dosering · Row")
    expect(row).to_have_text("4:00")
    row.tap()
    expect(panel.get_by_label("Sekund",exact=True)).to_have_value("240")
    expect(button(panel,"Maks meter på klokka")).to_have_attribute("aria-pressed","true")
    expect(panel.get_by_label("Meter",exact=True)).to_have_count(0)


with sync_playwright() as pw:
    chrome=os.environ.get("CHROMIUM_PATH")
    browser=pw.chromium.launch(headless=True,**({"executable_path":chrome,"args":["--no-sandbox","--disable-dev-shm-usage"]} if chrome else {}))
    for width,height,journey in [(390,844,run),(320,568,run),(390,844,legacy),(390,844,extracted_copy)]:
        if os.environ.get("INLINE_ROW_LEGACY_ONLY") and journey is not legacy: continue
        if os.environ.get("INLINE_COPY_ONLY") and journey is not extracted_copy: continue
        cx=browser.new_context(viewport={"width":width,"height":height},locale="nn-NO",has_touch=True,service_workers="block")
        off=[]; errors=[]
        def route(r):
            if r.request.url.startswith(BASE+"/"):return r.continue_()
            off.append(r.request.url);return r.abort()
        cx.route("**/*",route)
        page=cx.new_page();page.set_default_timeout(7000)
        page.on("pageerror",lambda error:errors.append(str(error)))
        try:journey(page)
        except Exception:
            print(page.locator("body").aria_snapshot(),flush=True)
            raise
        assert not off and not errors,(off,errors)
        print(width,journey.__name__,"PASS: inline 4-minute row, no 500 m, correct serialized clock and distance result UI",flush=True)
        cx.close()
