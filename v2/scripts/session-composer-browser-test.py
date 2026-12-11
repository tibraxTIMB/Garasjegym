"""Session queue with the actual Training component and isolated WOD catalogue."""
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
DRAFT="garasjegym.workout-draft.v1.demo-member"
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,568),(390,844),(844,390),(800,1280)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
  ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
  page=ctx.new_page();errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  try:
   page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training")
   page.get_by_role("button",name="Vel WOD-ar til økta",exact=False).click(timeout=15000)
   queue=page.get_by_role("region",name="Set saman økt")
   queue.get_by_role("button",name="Oppvarming",exact=True).click()
   queue.get_by_role("button",name="Legg til Audit Quality & Row",exact=True).click()
   queue.get_by_role("button",name="Hovud-WOD",exact=True).click()
   queue.get_by_role("button",name="Legg til Audit Svart Motor",exact=True).click()
   selected=queue.locator(".gg-session-selected-row")
   expect(selected).to_have_count(2)
   expect(selected.first.locator("b")).to_have_text("0")
   expect(selected.nth(1).locator("b")).to_have_text("A")
   assert selected.first.get_by_role("button",name="Øvingar i Audit Quality & Row").bounding_box()["width"]>=43
   queue.get_by_role("button",name="Øvingar i Audit Quality & Row",exact=True).click()
   expect(queue.get_by_role("region",name="Øvingar i Audit Quality & Row")).to_be_visible()
   queue.get_by_role("button",name="Lukk øvingsinfo",exact=True).click()
   queue.get_by_role("button",name="Flytt Audit Svart Motor opp",exact=True).click()
   expect(selected.first).to_contain_text("Audit Svart Motor")
   expect(selected.first.locator("b")).to_have_text("A")
   queue.get_by_role("button",name="Flytt Audit Svart Motor ned",exact=True).click()
   expect(selected.first).to_contain_text("Audit Quality & Row")
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(w,h)
   # Skill practice is part of the session, never a copied library WOD.
   queue.get_by_role("button",name="Progresjon",exact=True).click()
   queue.get_by_role("button",name="Strict pull-up",exact=False).first.click(timeout=15000)
   queue.get_by_role("group",name="Nivå",exact=True).get_by_role("button",name="2",exact=True).click()
   queue.get_by_role("group",name="Planlagd øvingstid").get_by_role("button",name="5 min",exact=True).click()
   queue.get_by_role("button",name="Bruk dette steget",exact=True).click()
   expect(selected).to_have_count(3)
   queue.get_by_role("button",name="Flytt Strict pull-up opp",exact=True).click()
   expect(selected.nth(1)).to_contain_text("Strict pull-up")
   queue.get_by_role("button",name="Gjer klar økta",exact=True).click()
   page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').source?.session_wod_ids?.length===2",arg=DRAFT)
   draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",DRAFT)
   assert draft["source"]["session_wod_ids"]==["audit-quality","audit-shared-chipper"]
   assert "id" not in draft["source"]
   blocks=draft["source"]["timer_settings"]["workout_schema"]["wod_engine"]["blocks"]
   assert blocks[0]["warmup_group"] and blocks[2]["samspel"]["targets"][1]["unit"]=="m"
   assert blocks[2]["session_timer_settings"]["workout_schema"]["time_cap_seconds"]==1200
   skill=blocks[1]
   assert skill["kind"]=="skill" and skill["skill"]["concept_id"]=="pullup"
   assert skill["skill"]["stage"]==2 and skill["skill"]["minutes"]==5
   assert skill["items"]==[] and skill["scoreMode"]=="none"
   assert not skill.get("source_wod_id")
   assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
   assert not errors,errors
  except Exception:
   print("SESSION COMPOSER",w,h,page.locator("body").inner_text()[:3500],errors,flush=True)
   raise
  finally:
   ctx.close()
 browser.close()
print("Session selection, ordering, warmup and exact native Chipper timer snapshot passed.")


# Exercise actual skill runtime, not just its serialized queue.
# Both practiced and skipped must survive reload and never become a scored WOD.
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(844,390),(800,1280)]:
  for status,label in [("practiced","Øvd ferdig"),("skipped","Hopp over")]:
   ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
   ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
   page=ctx.new_page();errors=[]
   page.on("pageerror",lambda e:errors.append(str(e)))
   try:
    page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training")
    page.get_by_role("button",name="Vel WOD-ar til økta",exact=False).click(timeout=15000)
    queue=page.get_by_role("region",name="Set saman økt")
    queue.get_by_role("button",name="Progresjon",exact=True).click()
    queue.get_by_role("button",name="Strict pull-up",exact=False).first.click(timeout=15000)
    queue.get_by_role("group",name="Nivå",exact=True).get_by_role("button",name="2",exact=True).click()
    queue.get_by_role("button",name="Bruk dette steget",exact=True).click()
    queue.get_by_role("button",name="Hovud-WOD",exact=True).click()
    queue.get_by_role("button",name="Legg til Audit Svart Motor",exact=True).click()
    expect(queue.locator(".gg-session-selected-row").first).to_contain_text("Strict pull-up")
    queue.get_by_role("button",name="Gjer klar økta",exact=True).click()
    page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').source?.session_wod_ids?.length===1",arg=DRAFT)
    practice=page.get_by_role("region",name="Progresjonstrening",exact=True)
    start=page.get_by_role("region",name="Gjennomgang før start").get_by_role("button",name="Opne treningstimer",exact=True)
    expect(start).to_be_visible()
    start.click()
    expect(practice).to_be_visible(timeout=15000)
    expect(practice).to_contain_text("Trekkstyrke")
    expect(practice).to_contain_text("Gjennomføring er ikkje godkjend meistring")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(w,h)
    # A reload before acting must preserve the pending practice step.
    token=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).saveToken",DRAFT)
    page.reload(wait_until="domcontentloaded")
    expect(start.or_(practice)).to_be_visible(timeout=15000)
    if start.is_visible(): start.click()
    expect(practice).to_be_visible(timeout=15000)
    expect(practice).to_contain_text("Trekkstyrke")
    practice.get_by_role("button",name=label,exact=True).click()
    page.wait_for_function("([k,s])=>{const t=JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot;return t?.active_block_index===1&&t?.block_results?.[0]?.skill_practice_status===s}",arg=[DRAFT,status])
    page.reload(wait_until="domcontentloaded")
    # The fixed full-screen timer may leave its composite wrapper with no layout box.
    # Require the actual interactive Chipper screen and verify persisted progress below.
    expect(page.locator(".engine-timer")).to_be_visible(timeout=15000)
    if not page.locator(".gg-live-timer").is_visible():
     page.get_by_role("button",name="Stor klokke",exact=True).click(timeout=15000)
    progress=page.get_by_role("region",name="Chipper-framdrift")
    expect(progress).to_be_visible(timeout=15000)
    expect(progress).to_contain_text("0/2 ferdige")
    expect(progress).to_contain_text("Wall Ball Shot")
    expect(page.get_by_role("button",name="Start no",exact=True).first).to_be_visible()
    expect(practice).to_have_count(0)
    page.wait_for_function("([k,s])=>{const t=JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot;return t?.active_block_index===1&&t?.block_results?.[0]?.skill_practice_status===s}",arg=[DRAFT,status])
    draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",DRAFT)
    assert draft["saveToken"]==token
    snapshot=draft["timerSnapshot"]
    assert snapshot["active_block_index"]==1
    assert snapshot["block_results"]["0"]["skill_practice_status"]==status
    assert snapshot["block_results"]["0"]["elapsed"]==0
    assert snapshot["block_results"]["0"]["roundsCompleted"]==0
    assert snapshot["block_summary"][0]["scoreMode"]=="none"
    assert snapshot["block_summary"][0]["source_wod_id"] is None
    assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
    assert not errors,errors
   except Exception:
    print("SKILL RECOVERY",w,h,status,page.locator("body").inner_text()[:3500],errors,flush=True)
    raise
   finally:
    ctx.close()
 browser.close()
print("Skill practice: actual practiced/skipped runtime, pending and completed draft recovery, unscored part, three viewports passed.")
