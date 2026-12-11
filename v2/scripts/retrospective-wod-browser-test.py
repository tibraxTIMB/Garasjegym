"""Real Training component with isolated demo data: manual WOD selection, no clock."""
import os
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4173"
KEY="garasjegym.workout-draft.v1.demo-member"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(320,568),(390,844),(844,390),(800,1280)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
        ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
        page=ctx.new_page()
        try:
            page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training")
            tile=page.locator(".gg-training-home-actions .training-afterregister-link")
            expect(tile).to_be_visible(timeout=20000)
            geometry=page.locator(".gg-training-home-actions").evaluate("""grid=>{
              const cards=[...grid.querySelectorAll(':scope > button')].filter(b=>b.getClientRects().length)
              const target=grid.querySelector('.training-afterregister-link'), rect=target.getBoundingClientRect()
              const col=cards.filter(b=>Math.abs(b.getBoundingClientRect().left-rect.left)<2&&b!==target)
              const style=getComputedStyle(target), expected=getComputedStyle(cards.find(b=>b!==target))
              return {sameWidth:col.length>0&&col.some(b=>Math.abs(b.getBoundingClientRect().width-rect.width)<2),margin:style.margin,padding:style.padding,expectedPadding:expected.padding,inside:rect.left>=grid.getBoundingClientRect().left-1&&rect.right<=grid.getBoundingClientRect().right+1}
            }""")
            assert geometry["inside"] and geometry["sameWidth"] and geometry["margin"]=="0px" and geometry["padding"]==geometry["expectedPadding"], geometry
            log=page.locator(".gg-training-home-shortcuts button").filter(has_text="Treningslogg")
            expect(log).to_be_visible()
            label=log.locator("strong")
            layout=label.evaluate("""el=>{
              const range=document.createRange();range.selectNodeContents(el);
              const rects=[...range.getClientRects()], button=el.closest('button').getBoundingClientRect()
              return {lines:rects.length,inside:rects.every(r=>r.left>=button.left-1&&r.right<=button.right+1),text:el.textContent}
            }""")
            assert layout["lines"]==1 and layout["inside"] and layout["text"]=="Treningslogg",layout
            page.get_by_role("button",name="Etterregistrering",exact=False).click(timeout=20000)
            page.get_by_role("button",name="WOD frå biblioteket",exact=False).click(timeout=10000)
            page.get_by_placeholder("Søk etter WOD …").fill("Audit ACTA")
            page.get_by_role("button",name="Audit ACTA",exact=False).click(timeout=10000)
            result=page.locator(".gg-acta-result")
            expect(result).to_be_visible(timeout=15000)
            expect(page.locator(".gg-live-timer")).to_have_count(0)
            expect(page.get_by_role("region",name="Gjennomgang før start")).to_have_count(0)
            page.wait_for_function("key=>{const d=JSON.parse(localStorage.getItem(key)||'{}');return d.manualEntry===true&&d.manualLibraryEntry===true&&d.finishOpen===true&&d.sessionPrepared===false&&d.source?.id==='audit-acta-score'&&d.timerSnapshot?.elapsed===0&&d.timerSnapshot?.running===false}",arg=KEY)
            page.reload()
            expect(result).to_be_visible(timeout=15000)
            expect(page.locator(".gg-live-timer")).to_have_count(0)
            print("Manual library selection and restored result draft PASS",w,h)
        finally:
            ctx.close()
    browser.close()
