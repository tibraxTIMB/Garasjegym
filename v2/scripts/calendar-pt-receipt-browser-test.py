"""A lost PT save response must never add a second appointment on retry."""
from playwright.sync_api import expect,sync_playwright

URL="http://127.0.0.1:4173"
KEY="gg.audit.admin-calendar.pt"
TITLE="Syntetisk PT med mista kvittering"
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,568),(390,844)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,timezone_id="Europe/Oslo")
  off=[]
  def route(r):
   if r.request.url.startswith(URL+"/"):return r.continue_()
   off.append(r.request.url);r.abort()
  ctx.route("**/*",route)
  page=ctx.new_page();errors=[]
  page.set_default_timeout(9000)
  page.on("pageerror",lambda e:errors.append(str(e)))
  try:
   page.goto(URL+"/ui-audit.html?scenario=audit-admin&screen=admin-calendar&lostPtReceipt=1",wait_until="domcontentloaded")
   opener=page.get_by_role("button",name="Legg til",exact=True).first
   opener.focus()
   opener.click()
   actions=page.get_by_role("dialog",name="Legg til på vald dato")
   expect(actions.get_by_role("button",name="Dagens WOD",exact=True)).to_be_focused()
   actions.get_by_role("button",name="Anna avtale",exact=True).focus()
   page.keyboard.press("Tab")
   expect(actions.get_by_role("button",name="Lukk",exact=True)).to_be_focused()
   page.keyboard.press("Shift+Tab")
   expect(actions.get_by_role("button",name="Anna avtale",exact=True)).to_be_focused()
   page.keyboard.press("Escape")
   expect(actions).to_have_count(0)
   expect(opener).to_be_focused()
   opener.click()
   page.get_by_role("button",name="PT-time",exact=True).click()
   form=page.get_by_role("dialog",name="Ny avtale")
   form.get_by_label("Tittel",exact=True).fill(TITLE)
   form.get_by_role("combobox",name="Kunde (valfritt)").select_option("demo-member")
   form.get_by_role("button",name="45",exact=True).click()
   tomorrow=page.evaluate("""()=>{const d=new Date();d.setDate(d.getDate()+1);d.setHours(15,20,0,0);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}""")
   form.get_by_label("Start",exact=True).fill(tomorrow)
   expect(form.get_by_text("45 min · Slutt",exact=False)).to_be_visible()
   form.get_by_role("button",name="Opprett avtale",exact=True).click()
   expect(form.get_by_role("alert")).to_contain_text("Lagring er ikkje stadfesta")
   expect(form.get_by_label("Tittel",exact=True)).to_be_disabled()
   expect(form.get_by_role("combobox",name="Kunde (valfritt)")).to_be_disabled()
   [prior]=page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",KEY)
   assert prior["duration_minutes"]==45 and prior["client_id"]=="demo-member"
   form.get_by_role("button",name="Kontroller same avtale",exact=True).click()
   expect(form).to_have_count(0)
   expect(page.get_by_text("PT-time oppretta og knytt til kunden.",exact=True)).to_be_visible()
   assign=page.get_by_role("dialog",name="Tildel WOD til Demomedlem med eit langt visningsnamn")
   expect(assign).to_be_visible()
   assign.get_by_role("button",name="Stålsnakke",exact=False).click()
   assign.get_by_role("button",name="Bruk val (1)",exact=True).click()
   linked=assign.get_by_role("combobox",name="PT-avtale")
   expect(linked).to_be_disabled()
   expect(linked).to_have_value(prior["id"])
   assign.get_by_label("PT-notat (valfritt)").fill("Førebu romaskina")
   confirm=assign.get_by_role("button",name="Stadfest tildeling",exact=True)
   expect(confirm).to_be_disabled()
   assign.get_by_role("checkbox",name="Dette er ei planlagd gjentaking").check()
   expect(confirm).to_be_enabled()
   if w==320:
    # An intervening cancellation must not silently degrade to a free WOD.
    page.evaluate("""k=>{const rows=JSON.parse(sessionStorage.getItem(k));rows[0].status='cancelled';sessionStorage.setItem(k,JSON.stringify(rows))}""",KEY)
    assign.get_by_role("button",name="Stadfest tildeling",exact=True).click()
    expect(assign.get_by_role("alert")).to_contain_text("PT-avtalen er ikkje lenger tilgjengeleg")
    assert page.evaluate("()=>sessionStorage.getItem('gg.audit.admin-calendar.assignments')") is None
    page.evaluate("(k)=>{const rows=JSON.parse(sessionStorage.getItem(k));rows[0].status='planned';sessionStorage.setItem(k,JSON.stringify(rows))}",KEY)
   assign.get_by_role("button",name="Stadfest tildeling",exact=True).click()
   expect(assign).to_have_count(0)
   expect(page.get_by_text("PT-time og WOD-tildeling er lagra.",exact=True)).to_be_visible()
   [assigned]=page.evaluate("()=>JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.assignments'))")
   assert assigned["linked_session_id"]==prior["id"] and assigned["member_id"]==prior["client_id"]
   assert assigned["wod_id"]=="demo-wod" and assigned["coach_note"]=="Førebu romaskina"
   assert "scheduled_date" not in assigned and assigned["due_date"] is None
   assert page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",KEY)==[prior]
   assert page.evaluate("k=>sessionStorage.getItem(k+'.inserts')",KEY)=="1"
   assert not off and not errors,(off,errors)
   print(f"{w}×{h}: 45 min, lost response, exactly one appointment, correct customer and exact linked WOD; cancellation gate checked on 320")
  except Exception:
   print(page.locator("body").inner_text(timeout=2500)[:5000],errors,off,flush=True);raise
  finally:ctx.close()
 browser.close()
