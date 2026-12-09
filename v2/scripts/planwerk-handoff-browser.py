"""Synthetic PLANWERK - production components, strictly local audit transport."""
import json
from datetime import datetime, timedelta
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:4173"
URL=BASE+"/ui-audit.html?scenario=audit-admin&screen=admin-calendar&planqa=1"
AP="gg.qa.planwerk.pt_sessions"
ASSIGN="gg.qa.planwerk.pt_wod_assignments"
CLIENT="Demomedlem med eit langt visningsnamn"
Day=(datetime.now()+timedelta(days=2)).strftime("%Y-%m-%d")
SEED=[
 {"id":"fixture-other-customer","client_id":"demo-admin","title":"Synthetic other customer","starts_at":Day+"T08:00:00.000Z","duration_minutes":45,"status":"planned"},
 {"id":"fixture-existing-slot","client_id":"demo-member","title":"Synthetic same customer existing","starts_at":Day+"T10:00:00.000Z","duration_minutes":45,"status":"planned"},
 {"id":"fixture-cancelled-slot","client_id":"demo-member","title":"Synthetic already cancelled","starts_at":Day+"T11:00:00.000Z","duration_minutes":45,"status":"cancelled"},
]

def data(page,key):
    return page.evaluate("(key)=>JSON.parse(sessionStorage.getItem(key)||'[]')",key)

def make(page,title,time):
    page.get_by_role("button",name="Legg til",exact=True).first.click()
    page.get_by_role("dialog",name="Legg til på vald dato").get_by_role("button",name="PT-time",exact=True).click()
    form=page.get_by_role("dialog",name="Ny avtale")
    form.get_by_label("Tittel",exact=True).fill(title)
    form.locator("select").filter(has=page.locator('option[value="demo-member"]')).select_option("demo-member")
    form.locator('input[type=datetime-local]').first.fill(Day+"T"+time)
    form.get_by_role("button",name="Opprett avtale",exact=True).click()
    win=page.get_by_role("dialog",name="Tildel WOD til "+CLIENT,exact=True)
    expect(win).to_be_visible(timeout=15000)
    row=next(x for x in data(page,AP) if x["title"]==title)
    assert row["client_id"]=="demo-member"
    return row,win

def choose(win,row):
    win.locator(".wod-picker-option").filter(has_text="Stålsnakke").click()
    win.get_by_role("button",name="Bruk val (1)",exact=True).click()
    locked=win.get_by_role("combobox",name="PT-avtale",exact=True)
    expect(locked).to_have_value(row["id"])
    expect(locked).to_be_disabled()
    assert locked.locator("option").count()==2
    repeat=win.get_by_role("checkbox",name="Dette er ei planlagd gjentaking",exact=True)
    if repeat.is_visible():
        repeat.check()

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    ctx=browser.new_context(viewport={"width":1440,"height":1000},locale="nn-NO",timezone_id="Europe/Oslo")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    ctx.add_init_script("if(!sessionStorage.getItem("+json.dumps(AP)+"))sessionStorage.setItem("+json.dumps(AP)+","+json.dumps(json.dumps(SEED))+")")
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    try:
        page.goto(URL,wait_until="domcontentloaded")
        row,win=make(page,"Synthetic new PT appointment","14:15")
        choose(win,row)
        win.get_by_role("button",name="Stadfest tildeling",exact=True).click()
        expect(win).to_be_hidden()
        assignments=data(page,ASSIGN)
        assert len(assignments)==1,assignments
        a=assignments[0]
        assert (a["linked_session_id"],a["member_id"],a["wod_id"],a["assigned_by"])==(row["id"],"demo-member","demo-wod","demo-admin"),a

        aborted,win=make(page,"Synthetic closed picker","15:15")
        win.get_by_role("button",name="Avbryt",exact=True).click()
        expect(win).to_be_hidden()
        assert next(s for s in data(page,AP) if s["id"]==aborted["id"])==aborted
        assert data(page,ASSIGN)==assignments

        cancelled,win=make(page,"Synthetic cancelled during handoff","16:15")
        choose(win,cancelled)
        # Simulate an independent cancellation already returned by the backend.
        page.evaluate("""([key,id])=>{const rows=JSON.parse(sessionStorage.getItem(key));
          const own=rows.find(r=>r.id===id);own.status='cancelled';sessionStorage.setItem(key,JSON.stringify(rows));
        }""",[AP,cancelled["id"]])
        win.get_by_role("button",name="Stadfest tildeling",exact=True).click()
        expect(win.get_by_role("alert").filter(has_text="PT-avtalen er ikkje lenger tilgjengeleg")).to_be_visible()
        assert data(page,ASSIGN)==assignments
        assert data(page,AP)[:len(SEED)]==SEED
        assert not errors,errors
        print("PLANWERK exact saved slot and client: one assignment; old slots unmodified; dismiss preserves appointment; cancelled slot rejected on re-read.")
    except Exception:
        print("PLANWERK body:",page.locator("body").inner_text()[:9000])
        print("Browser errors:",errors)
        raise
    finally:
        ctx.close()
        browser.close()
