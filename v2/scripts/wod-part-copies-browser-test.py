"""Real mobile WOD builder with a sessionStorage-only backend (never production)."""
import os
from playwright.sync_api import sync_playwright, expect

BASE="http://127.0.0.1:"+os.environ.get("EMOM_AUDIT_PORT","4173")
def button(scope,name):
    return scope.get_by_role("button",name=name,exact=True)

def add_complex(page):
    extras=page.get_by_role("region",name="Neste WOD-del").locator("details.gg-wod-extra-actions")
    if not extras.evaluate("(el) => el.open"):
        extras.locator("summary").first.tap()
    button(extras,"Legg til kompleks").tap()
    picker=page.get_by_role("dialog",name="Lag eige kompleks")
    for name in ("Power Clean","Dumbbell Hang Clean","Clean and Jerk"):
        picker.get_by_role("searchbox").fill(name)
        button(picker,"+ "+name).tap()
    button(picker,"Legg til kompleks · 3 øvingar").tap()

def run(page):
    page.get_by_placeholder("Namn på WOD",exact=True).fill("Fire gonger fire")
    button(page,"EMOM").tap()
    button(page,"Alle i same intervall").tap()
    button(page.get_by_role("group",name="Intervall · hurtigval"),"4 min").tap()
    button(page.get_by_role("group",name="Tal intervall · hurtigval"),"4").tap()
    expect(button(page,"Legg til øving")).to_be_visible()
    add_complex(page)
    button(page,"Ny øktdel").tap()
    page.get_by_role("region",name="Oppsett for aktiv del").get_by_label("Format for delen").select_option("AMRAP")
    expect(page.get_by_role("dialog",name="Format og tid for øktdelen")).to_have_count(0)
    settings=page.get_by_role("region",name="Oppsett for aktiv del")
    button(settings,"4 min").tap()
    button(page,"Sjå WOD").tap()

    panel=page.locator("details").filter(has=page.get_by_text("Lagra øktdelar som eigne WOD-ar",exact=True))
    panel.locator("summary").tap()
    save=button(panel,"Lagra valde privat")
    expect(save).to_be_disabled()
    panel.get_by_role("checkbox",name="Del A · EMOM · 16:00").check()
    save.tap()
    expect(page.get_by_role("status").filter(has_text="Éin privat WOD-kopi lagra. Originalen er uendra.")).to_be_visible()
    # The other part can still be edited independently and was never overwritten.
    expect(page.get_by_placeholder("Gi økta eit namn",exact=True)).to_have_value("Fire gonger fire")
    expect(panel.get_by_role("checkbox",name="Del A · EMOM · 16:00")).not_to_be_checked()
    button(panel,"Vel alle").tap()
    save.tap()
    expect(panel.get_by_role("alert")).to_contain_text("legg til minst éi øving")
    button(page.locator(".gg-workspace-header"),"Tilbake").tap()
    add_complex(page)
    button(page,"Sjå WOD").tap()
    if not panel.evaluate("(el) => el.open"):
        panel.locator("summary").tap()
    button(panel,"Vel alle").tap()
    save.tap()
    expect(page.get_by_role("status").filter(has_text="2 private WOD-kopiar lagra. Originalen er uendra.")).to_be_visible()
    batches=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")
    assert list(map(len,batches))==[1,2],batches
    first,second,third=batches[0]+batches[1]
    assert len({row["id"] for row in [first,second,third]})==3
    assert all(row["is_published"] is False and row["created_by"]=="demo-admin" for row in [first,second,third])
    for row in (first,second):
        settings=row["timer_settings"]; schema=settings["workout_schema"]
        assert row["format"]=="EMOM" and row["duration_minutes"]==16 and settings["rounds"]==4
        assert schema["interval"]["work_every_seconds"]==240 and schema["emom_layout"]=="all"
        assert len(schema["items"])==1 and len(schema["items"][0]["complex_steps"])==3
        assert schema["items"][0]["minute_slot"]=="1,2,3,4"
        assert schema["items"][0]["levels"]["rx"]["reps"]
    assert third["format"]=="AMRAP" and third["duration_minutes"]==4 and third["timer_settings"]["workout_schema"]["time_cap_seconds"]==240
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")

def four_amrap(page):
    def exercise(name):
        button(page,"Legg til øving").tap()
        picker=page.get_by_role("region",name="Vel øvingar til WOD")
        picker.get_by_role("searchbox").fill(name)
        picker.get_by_role("searchbox").press("Enter")
        picker.locator(".wod-exercise-card").filter(has=page.get_by_text(name,exact=True)).locator(".wod-add-button").tap()
        picker.locator(".wod-library-ok-top").tap()

    page.get_by_placeholder("Namn på WOD",exact=True).fill("Fire AMRAP på fire minutt")
    button(page,"AMRAP").tap()
    button(page,"AMRAP-tid · endra tid").tap()
    button(page.get_by_role("group",name="Hurtigval i min"),"4").tap()
    expect(button(page,"Legg til øving")).to_be_visible()
    movements=("Power Clean","Dumbbell Hang Clean","Clean and Jerk","Front Squat")
    exercise(movements[0])
    for name in movements[1:]:
        button(page,"Ny øktdel").tap()
        page.get_by_role("region",name="Oppsett for aktiv del").get_by_label("Format for delen").select_option("AMRAP")
        expect(page.get_by_role("dialog",name="Format og tid for øktdelen")).to_have_count(0)
        settings=page.get_by_role("region",name="Oppsett for aktiv del")
        button(settings,"4 min").tap()
        exercise(name)
    timeline=page.get_by_role("navigation",name="Delar i WOD-en")
    expect(button(timeline,"Del D · AMRAP")).to_have_attribute("aria-pressed","true")
    expect(button(timeline,"Endra format og tid for Del D")).to_have_count(1)
    expect(button(timeline,"Endra format og tid for Del B")).to_have_count(0)
    for letter in "ABCD":
        expect(button(timeline,"Del "+letter+" · AMRAP")).to_have_count(1)
    button(timeline,"Del B · AMRAP").tap()
    expect(button(timeline,"Del B · AMRAP")).to_have_attribute("aria-pressed","true")
    expect(button(timeline,"Endra format og tid for Del B")).to_have_count(1)
    expect(button(timeline,"Endra format og tid for Del D")).to_have_count(0)
    if page.viewport_size["width"] <= 390:
        geometry=page.locator(".admin-create-form").evaluate("""box => {
          const bounds = node => node.getBoundingClientRect();
          const actions = [...box.querySelectorAll('.gg-exercise-actions > button')].map(bounds);
          const parts = [...box.querySelectorAll('.gg-part-chip > button')].map(bounds);
          return {rail:bounds(box.querySelector('.gg-logical-parts')).height,
            rows: new Set(actions.map(b => Math.round(b.top))).size,
            controls:[...actions,...parts].map(b => [b.width,b.height]),
            doseAt:bounds(document.querySelector('.gg-compact-dose-grid')).top+scrollY};
        }""")
        assert geometry["rail"] <= 100 and geometry["rows"] == 1, geometry
        assert all(w >= 44 and h >= 44 for w,h in geometry["controls"]), geometry
        assert geometry["doseAt"] < 680, geometry
    button(page,"Endra format og tid for Del B").tap()
    advanced=page.get_by_role("dialog",name="Format og tid for øktdelen")
    expect(advanced.get_by_role("combobox",name="Format",exact=True)).to_have_value("AMRAP")
    expect(button(advanced,"Øktlengd · endra tid")).to_have_text("4")
    button(advanced,"Ferdig").tap()
    expect(button(timeline,"Del B · AMRAP")).to_have_attribute("aria-pressed","true")
    button(page,"Sjå WOD").tap()
    panel=page.locator("details").filter(has=page.get_by_text("Lagra øktdelar som eigne WOD-ar",exact=True))
    panel.locator("summary").tap()
    for letter in "ABCD":
        expect(panel.get_by_role("checkbox",name=f"Del {letter} · AMRAP · 4:00")).to_be_visible()
    button(panel,"Vel alle").tap()
    save=button(panel,"Lagra valde privat")
    save.tap()
    expect(page.get_by_role("status").filter(has_text="4 private WOD-kopiar lagra. Originalen er uendra.")).to_be_visible()
    batches=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")
    assert list(map(len,batches))==[4],batches
    rows=batches[0]
    assert len({row["id"] for row in rows})==4
    for index,(row,name) in enumerate(zip(rows,movements)):
        assert row["is_published"] is False and row["created_by"]=="demo-admin"
        assert row["name"]==f"Fire AMRAP på fire minutt · Del {'ABCD'[index]} · AMRAP"
        assert row["format"]=="AMRAP" and row["duration_minutes"]==4
        timer=row["timer_settings"]; schema=timer["workout_schema"]
        assert timer["duration_seconds"]==schema["duration_seconds"]==schema["time_cap_seconds"]==240
        assert [item["exercise_name"] for item in schema["items"]]==[name]
        assert schema["items"][0]["levels"]["rx"]["reps"]
    expect(page.get_by_placeholder("Gi økta eit namn",exact=True)).to_have_value("Fire AMRAP på fire minutt")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")



def technique_part(page):
    def exercise(name):
        button(page,"Legg til øving").tap()
        picker=page.get_by_role("region",name="Vel øvingar til WOD")
        picker.get_by_role("searchbox").fill(name)
        picker.get_by_role("searchbox").press("Enter")
        picker.locator(".wod-exercise-card").filter(has=page.get_by_text(name,exact=True)).locator(".wod-add-button").tap()
        picker.locator(".wod-library-ok-top").tap()
    page.get_by_placeholder("Namn på WOD",exact=True).fill("Fri teknikk")
    button(page,"AMRAP").tap()
    button(page,"AMRAP-tid · endra tid").tap()
    button(page.get_by_role("group",name="Hurtigval i min"),"4").tap()
    exercise("Front Squat")
    button(page,"Ny øktdel").tap()
    page.get_by_role("region",name="Oppsett for aktiv del").get_by_label("Format for delen").select_option("Teknikkøving")
    exercise("Power Clean")
    exercise("Dumbbell Hang Clean")
    timeline=page.get_by_role("navigation",name="Delar i WOD-en")
    expect(button(timeline,"Del B · Teknikkøving")).to_have_attribute("aria-pressed","true")
    free=page.get_by_role("region",name="Teknikkøving utan doseringskrav")
    expect(free).to_contain_text("Power Clean")
    expect(free).to_contain_text("Dumbbell Hang Clean")
    expect(page.locator(".gg-compact-dose-grid")).to_have_count(0)
    button(page,"Sjå WOD").tap()
    panel=page.locator("details").filter(has=page.get_by_text("Lagra øktdelar som eigne WOD-ar",exact=True))
    panel.locator("summary").tap()
    button(panel,"Vel alle").tap()
    button(panel,"Lagra valde privat").tap()
    expect(page.get_by_role("status").filter(has_text="2 private WOD-kopiar lagra. Originalen er uendra.")).to_be_visible()
    rows=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")[0]
    assert len(rows)==2,rows
    normal,technique=rows
    assert normal["format"]=="AMRAP"
    schema=technique["timer_settings"]["workout_schema"]
    assert schema["flowPurpose"]=="build" and schema["flowReporting"]=="done" and schema["technique_practice"]
    assert [item["exercise_name"] for item in schema["items"]]==["Power Clean","Dumbbell Hang Clean"]
    assert all(item["reps"] is None and item["load_kg"] is None and item["levels"]["rx"]["reps"]=="" for item in schema["items"])
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chrome=os.environ.get("CHROMIUM_PATH")
        browser=pw.chromium.launch(headless=True,**({"executable_path":chrome,"args":["--no-sandbox","--disable-dev-shm-usage"]} if chrome else {}))
        for width,height,journey in [(390,844,run),(768,1024,run),(320,640,four_amrap),(390,844,four_amrap),(768,1024,four_amrap),(390,844,technique_part)]:
            context=browser.new_context(viewport={"width":width,"height":height},locale="nn-NO",has_touch=True,service_workers="block")
            external=[]; errors=[]
            def local_only(route):
                if route.request.url.startswith(BASE+"/"):
                    return route.continue_()
                external.append(route.request.url)
                route.abort()
            context.route("**/*",local_only)
            page=context.new_page()
            page.on("pageerror",lambda error:errors.append(str(error)))
            page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder",wait_until="domcontentloaded")
            page.set_default_timeout(7000)
            try: journey(page)
            except Exception:
                print(page.locator("body").aria_snapshot(),flush=True)
                raise
            assert not errors and not external,(errors,external)
            print(width,journey.__name__,"PASS blank builder → private copies with their own clocks, exact timer/dose and unchanged parent")
            context.close()
