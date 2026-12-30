import re
"""Browser audit using only local synthetic data. Block all other network requests."""
import json,sys,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4173"
OUT=Path("ui-audit-results")
OUT.mkdir(exist_ok=True)
sizes=[(320,568),(360,800),(390,844),(430,932),(844,390),(768,1024),(1024,768),(1440,900)]
report=[]
failures=[]
def inspect(page):
    return page.evaluate("""() => {
      const view=document.documentElement.clientWidth;
      const root=Math.max(document.documentElement.scrollWidth,document.body.scrollWidth);
      const visible=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0};
      const overflow=[...document.querySelectorAll('button,input,select,textarea,h1,h2,h3,label')]
        .filter(e=>visible(e)&&!e.closest('[aria-hidden=true]')&&e.getBoundingClientRect().right>view+3&&e.getBoundingClientRect().left>=0)
        .filter(e=>!e.closest('.pt2-tabs,.hub-tabs,.gg-live-timer__lap-preview,[role=tablist]'))
        .slice(0,10).map(e=>({tag:e.tagName,text:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,90),right:Math.round(e.getBoundingClientRect().right)}));
      return {viewport:view,pageWidth:root,overflow,inputs:[...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(visible).length};
    }""")
def check(page,screen,w,h):
    data=inspect(page)
    data.update(screen=screen,width=w,height=h)
    report.append(data)
    print(json.dumps(data,ensure_ascii=False),flush=True)
    page.screenshot(path=str(OUT/f"{screen}-{w}x{h}.png"),full_page=False)
    if data["pageWidth"]>data["viewport"]+3: failures.append(f"{screen} {w}x{h}: document horizontal overflow {data['pageWidth']}")
def check_builder_geometry(page, screen, w, h):
    """Reject internal collapse even when the document fits its viewport."""
    issues = page.evaluate("""() => {
      const problems = [];
      const visible = e => {
        const r=e.getBoundingClientRect(), s=getComputedStyle(e);
        return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none' &&
          !e.closest('[hidden],[aria-hidden=true]');
      };
      const test = (selector, minWidth, minHeight, maxHeight=null, limit=12) => {
        for (const e of [...document.querySelectorAll(selector)].filter(visible).slice(0,limit)) {
          const r=e.getBoundingClientRect();
          if(r.width<minWidth-1 || r.height<minHeight-1 || (maxHeight!==null && r.height>maxHeight+1))
            problems.push({selector,text:e.textContent.trim().slice(0,60),width:Math.round(r.width),height:Math.round(r.height)});
        }
      };
      test('.gg-three-stage .gg-exercise-actions .wod-open-library',108,44,100);
      test('.wod-library-portal .wod-exercise-card',112,48);
      test('.wod-library-portal .wod-exercise-card .gg-picker-name',64,24);
      test('.wod-library-portal .wod-exercise-card .wod-add-button',44,44);
      // Ordinary unselected rows must stay compact; expanded details and long
      // names remain free to wrap. Check the actual controls, not CSS intent.
      test('.wod-library-portal.gg-sixstep-library .wod-exercise-card:not(.is-picked):not(:has(details[open])):not(:has(.wod-complex-sequence)):not(:has(a))',112,48,100,8);
      test('.wod-library-portal.gg-sixstep-library .gg-picker-exercise-info:not([open])>summary',44,44);
      test('.gg-studio-v2 .gg-part-workbench .gg-part-settings-button',44,44);
      test('.gg-studio-v2 .gg-compact-dose-tabs button',44,44);
      const rail=document.querySelector('.gg-studio-v2.gg-three-stage-2 .wizard-selected-stage');
      const doses=document.querySelector('.gg-studio-v2.gg-three-stage-2 .wizard-dose-stage');
      if(innerWidth>=700&&innerHeight<=500&&innerWidth>innerHeight&&rail&&doses&&visible(rail)&&visible(doses)){
        const a=rail.getBoundingClientRect(), b=doses.getBoundingClientRect();
        if(b.left<a.right-1||Math.abs(a.top-b.top)>16)problems.push({type:'short landscape must use side-by-side controls and dosage',rail:a.toJSON(),doses:b.toJSON()});
      }
      test('.gg-three-stage .gg-compact-time input',48,40);
      const brokenWord = e => {
        const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
        let n;
        while((n=walker.nextNode())) {
          if(!visible(n.parentElement))continue;
          for(const match of n.textContent.matchAll(/[A-Za-zÆØÅæøå]{3,12}/g)) {
            const range=document.createRange();
            range.setStart(n,match.index);
            range.setEnd(n,match.index+match[0].length);
            const rects=[...range.getClientRects()].filter(r=>r.width>0 && r.height>0);
            const lines=new Set(rects.map(r=>Math.round(r.top)));
            if(lines.size>=3) return match[0];
          }
        }
        return null;
      };
      for(const e of [...document.querySelectorAll('.gg-exercise-actions .wod-open-library,.wod-library-portal .gg-picker-name,.gg-three-stage .gg-sixstep-formats button')].filter(visible).slice(0,30)) {
        const word=brokenWord(e);
        if(word)problems.push({type:'word split across three or more lines',word,text:e.textContent.trim().slice(0,80)});
      }
      return problems;
    }""")
    if issues:
        failures.append(f"{screen} {w}x{h}: internal builder layout collapse {issues[:10]}")
    check(page,screen,w,h)

def open_page(context,path):
    page=context.new_page()
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(BASE+path,wait_until="domcontentloaded",timeout=20000)
    page.locator("#root > *").first.wait_for(timeout=15000)
    page.wait_for_timeout(350)
    return page,errors
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    # The same real admin grant must work on mobile cards and the PC table.
    for w,h,office in [(390,844,False),(1440,900,True)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,locale="nn-NO")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            path="/ui-audit.html?scenario=audit-admin&screen=platform-admin&member-access=1"+("&office=1" if office else "")
            page,errors=open_page(ctx,path)
            switch=page.get_by_role("switch",name="WOD-byggjar for Demomedlem med eit langt visningsnamn",exact=True)
            expect(switch).to_be_visible()
            expect(switch).to_have_attribute("aria-checked","false")
            switch.click()
            expect(switch).to_have_attribute("aria-checked","true")
            page.reload(wait_until="domcontentloaded")
            expect(switch).to_have_attribute("aria-checked","true")
            switch.click()
            expect(switch).to_have_attribute("aria-checked","false")
            check(page,"member-builder-access",w,h)
            assert not errors,errors
            page.close()
            page,errors=open_page(ctx,path+"&role=manager")
            expect(page.get_by_role("switch",name="WOD-byggjar for Demomedlem med eit langt visningsnamn",exact=True)).to_have_count(0)
            assert not errors,errors
        except Exception as error:
            failures.append(f"member-builder-access {w}x{h}: {type(error).__name__}: {error}")
            print(traceback.format_exc(),flush=True)
        finally:
            if page:page.close()
            ctx.close()
    # Platform Studio: real editor and standard timer, entirely synthetic data.
    for w,h in [(390,844),(1024,768)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,locale="nn-NO")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-admin&screen=platform-editor")
            studio=page.get_by_role("region",name="Plattformstudio")
            expect(studio).to_be_visible()
            studio.get_by_label("WOD-namn",exact=True).fill("Audit · fire stasjonar")
            studio.get_by_label("Rotasjonsvindauge (s)",exact=True).fill("120")
            studio.get_by_label("Byte (s)",exact=True).fill("15")
            expect(studio.locator(".gg-platform-identity")).to_contain_text("8:45")
            for i,name in enumerate(["Air squat","Dead hang","Row","Push-up"]):
                studio.locator(".gg-platform-grid > button").nth(i).click()
                studio.get_by_role("button",name="Legg til øving (0)",exact=True).click()
                picker=studio.get_by_role("region",name="Vel øvingar til stasjon")
                picker.get_by_role("button",name="Alle øvingar",exact=True).click()
                picker.get_by_placeholder("Namn eller utstyr",exact=True).fill(name)
                picker.get_by_role("button",name="Legg til "+name,exact=True).click()
                picker.get_by_role("button",name="Ferdig · 1 valde",exact=True).click()
            expect(studio.get_by_role("button",name="Lagra som WOD",exact=True)).to_be_enabled()
            check(page,"platform-editor",w,h)
            assert not errors,errors
            page.close()
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-admin&screen=platform-timer")
            live=page.get_by_role("region",name="Parallelle plattformstasjonar")
            expect(live).to_be_visible()
            expect(live.locator(".gg-platform-live-card")).to_have_count(4)
            expect(live).to_contain_text("Dead hang")
            expect(live).to_contain_text("EMOM")
            expect(live).to_contain_text("Chipper")
            check(page,"platform-timer",w,h)
            assert not errors,errors
        except Exception as error:
            failures.append(f"platform-studio {w}x{h}: {type(error).__name__}: {error}")
            print(traceback.format_exc(),flush=True)
        finally:
            if page:page.close()
            ctx.close()
    # Calorie Battle: the actual component, not a mock layout. No production writes.
    for w,h in [(320,568),(360,800),(390,844),(844,390),(768,1024),(1024,768),(1440,900)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,device_scale_factor=1,locale="nn-NO")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-admin&screen=calorie-battle-fit")
            page.get_by_role("textbox",name=re.compile("^Partnar ·")).fill("Brako")
            page.get_by_role("textbox",name=re.compile("^Gjest 1 ·")).fill("Svein")
            page.get_by_role("textbox",name=re.compile("^Gjest 2 ·")).fill("Guri")
            expect(page.get_by_role("button",name="Start om 10 s",exact=True)).to_have_count(0)
            page.get_by_role("button",name="Til timeren",exact=True).click()
            root=page.locator(".gg-cb--focused")
            expect(root).to_have_attribute("data-gg-battle","ready")
            expect(root.get_by_role("timer")).to_have_text("00:00")
            expect(root.locator(".gg-cb-status")).to_contain_text("6:00 per tur = 0 p")
            expect(root.locator(".gg-live-timer__tools button")).to_have_count(5)
            def assert_fit():
                geometry=root.evaluate("""e=>{const r=e.getBoundingClientRect();return {height:e.clientHeight,scroll:e.scrollHeight,top:r.top,bottom:r.bottom,viewport:innerHeight,buttons:[...e.querySelectorAll('.gg-cb-team-actions button,.gg-context-dock button')].map(b=>{const x=b.getBoundingClientRect();return {top:x.top,bottom:x.bottom,height:x.height,width:x.width}})}}""")
                assert geometry["scroll"]<=geometry["height"]+2,geometry
                assert geometry["top"]>=-1 and geometry["bottom"]<=geometry["viewport"]+1,geometry
                assert all(b["top"]>=0 and b["bottom"]<=geometry["viewport"]+1 and b["height"]>=43 and b["width"]>=43 for b in geometry["buttons"]),geometry
                assert len(geometry["buttons"])>=3,geometry
                clock=root.get_by_role("timer").bounding_box()
                header=root.locator(".gg-live-timer__header").bounding_box()
                footer=root.locator(".gg-live-timer__footer").bounding_box()
                assert clock and header and footer and clock["y"]>=header["y"]+header["height"]-2 and clock["y"]+clock["height"]<=footer["y"]+2, (clock,header,footer)
            assert_fit()
            root.get_by_role("button",name="Start om 10 s",exact=True).click()
            expect(root).to_have_attribute("data-gg-battle","prepare")
            root.get_by_role("button",name="Avbryt nedteljing",exact=True).click()
            expect(root).to_have_attribute("data-gg-battle","ready")
            root.get_by_role("button",name="Start no",exact=True).click()
            expect(root).to_have_attribute("data-gg-battle","work")
            assert_fit()
            lag1=root.get_by_role("article",name="Lag 1")
            lag2=root.get_by_role("article",name="Lag 2")
            expect(lag1).to_contain_text("Brako")
            expect(lag2).to_contain_text("Svein")
            expect(lag2).to_contain_text("Guri")
            expect(root.locator(".gg-cb-floor-grid > div")).to_have_count(6)
            lag1.get_by_role("button",name="+ Runde",exact=True).click()
            expect(lag1.locator(".gg-cb-lapstrip")).to_contain_text("Golvpoeng 0 p")
            page.wait_for_timeout(1100)  # no zero-second duplicate lap
            lag1.get_by_role("button",name="+ Runde",exact=True).click()
            expect(lag1.locator(".gg-cb-pair > div").first).to_contain_text("Brako")
            expect(lag1.locator(".gg-cb-pair > div").last).to_contain_text("Deg")
            assert_fit()
            root.get_by_role("button",name="Registrer CAL",exact=True).click()
            dialog=root.get_by_role("dialog",name="Registrer CAL")
            expect(dialog).to_be_visible()
            dialog.get_by_label("Lag 1 · Sykkel").fill("34")
            dialog.get_by_role("button",name="Ferdig",exact=True).click()
            expect(dialog).to_have_count(0)
            assert_fit()
            check(page,"calorie-battle-fit",w,h)
            assert not errors,errors
        except Exception as error:
            failures.append(f"calorie-battle-fit {w}x{h}: {type(error).__name__}: {error}")
            print(traceback.format_exc(),flush=True)
        finally:
            if page:page.close()
            ctx.close()
    # Explicit desktop companion test; synthetic catalogue, no production connection.
    for w,h in [(320,568),(390,844),(844,390),(1024,768),(1440,900),(1920,1080)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},accept_downloads=True,locale='nn-NO',timezone_id='Europe/Oslo')
        ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,'/ui-audit.html?scenario=audit-admin&screen=werkstatt')
            page.get_by_role('heading',name='WERKSTATT',exact=True).wait_for()
            check(page,'werkstatt-home',w,h)
            page.get_by_role('button',name='WOD-eksport',exact=True).click()
            page.get_by_role('button',name='Vel viste',exact=False).click()
            page.get_by_role('button',name='CSV',exact=True).wait_for()
            assert page.get_by_role('button',name='CSV',exact=True).is_enabled()
            with page.expect_download() as dl:
                page.get_by_role('button',name='CSV',exact=True).click()
            assert dl.value.suggested_filename.endswith('.csv')
            check(page,'werkstatt-export',w,h)
            page.get_by_role('button',name='Planimport',exact=True).click()
            page.get_by_role('textbox',name='Planfilinnhald').fill('week;day;title;wod;minutes;kind\n1;1;Grunnstyrke;;45;training')
            page.get_by_role('button',name='Kontroller plan',exact=True).click()
            page.get_by_role('button',name='Lagra ny planmal',exact=True).wait_for()
            assert page.get_by_role('button',name='Lagra ny planmal',exact=True).is_disabled()
            page.get_by_role('checkbox',name='Eg har kontrollert',exact=False).check()
            assert page.get_by_role('button',name='Lagra ny planmal',exact=True).is_enabled()
            check(page,'werkstatt-plan-review',w,h)
            page.get_by_role('button',name='LIBRARIUM',exact=True).click()
            page.get_by_role('heading',name='LIBRARIUM · øvingsbank').wait_for()
            check(page,'werkstatt-librarium',w,h)
            page.get_by_role('button',name='EXPORTWERK',exact=True).click()
            page.get_by_role('heading',name='EXPORTWERK 49 · eigne treningsdata').wait_for()
            check(page,'werkstatt-exportwerk',w,h)
            page.get_by_role('button',name='Oppvarming',exact=True).click()
            page.get_by_role('button',name='Panzer Mobility',exact=False).wait_for()
            assert page.get_by_role('button',name='Blitz Herz',exact=False).is_visible()
            check(page,'werkstatt-warmups',w,h)
            assert not errors,errors
        except Exception as error:
            failures.append(f'werkstatt {w}x{h}: {error}')
        finally:
            if page:page.close()
            ctx.close()
    # Actual personal PR controls and shared-dose component, with isolated storage.
    for w,h in [(390,844),(844,390)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,locale="nn-NO")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-frontdienst&screen=personal-pr")
            tiles=page.get_by_role("region",name="Mine PR-fliser")
            expect(tiles.locator("[data-pr-slot]")).to_have_count(8)
            tiles.get_by_role("button",name="Tilpass",exact=True).click()
            tiles.get_by_role("button",name="Vel øving for flis 8",exact=True).click()
            picker=tiles.get_by_role("dialog",name="Vel øving for flis 8")
            picker.get_by_role("textbox",name="Søk etter øving til flis").fill("Deadlift")
            picker.get_by_role("button",name="Deadlift",exact=False).first.click()
            expect(tiles.locator('[data-pr-slot="7"]')).to_contain_text("Markløft")
            tiles.get_by_role("button",name="Flytt flis 8 opp",exact=True).click()
            expect(tiles.locator('[data-pr-slot="6"]')).to_contain_text("Markløft")
            tiles.get_by_role("button",name="Ferdig",exact=True).click()
            page.reload(wait_until="domcontentloaded")
            expect(page.locator('[data-pr-slot="6"]')).to_contain_text("Markløft")
            check(page,"personal-pr",w,h)
            assert not errors,errors
            page.close()
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-frontdienst&screen=shared-dose")
            page.get_by_role("button",name="Felles dosering",exact=False).click()
            sets=page.get_by_role("textbox",name="Felles sett",exact=True)
            reps=page.get_by_role("textbox",name="Felles reps",exact=True)
            sets.fill("0")
            expect(sets).to_have_attribute("aria-invalid","true")
            expect(page.get_by_role("button",name="Bruk på 2 øvingar",exact=True)).to_be_disabled()
            sets.fill("3")
            reps.fill("8")
            expect(page.get_by_role("group",name="Numerisk tastatur")).to_have_count(0)
            page.get_by_role("button",name="Bruk eige tastatur",exact=True).click()
            page.get_by_role("button",name="Felles reps",exact=True).click()
            expect(page.get_by_role("group",name="Numerisk tastatur")).to_be_visible()
            page.get_by_role("button",name="Skriv direkte",exact=True).click()
            expect(sets).to_have_value("3")
            expect(reps).to_have_value("8")
            check(page,"shared-dose",w,h)
            page.get_by_role("button",name="Bruk på 2 øvingar",exact=True).click()
            assert page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.shared-dose'))")=={"sets":"3","reps":"8"}
            assert not errors,errors
        except Exception as error:
            failures.append(f"new-controls {w}x{h}: {type(error).__name__}: {error}")
            print(traceback.format_exc(),flush=True)
        finally:
            if page:page.close()
            ctx.close()
    # ACTA uses the actual Training component and isolated save RPC, not a visual fixture.
    for w,h in [(390,844),(844,390)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,locale="nn-NO")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=acta")
            page.on("dialog",lambda d:d.accept())
            # The normal WOD launch must now open the ready timer directly.
            expect(page.locator(".gg-live-timer")).to_be_visible(timeout=15000)
            expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_have_count(0)
            page.get_by_role("button",name="Start no",exact=True).first.click(timeout=10000)
            page.locator(".gg-live-timer__finish").click(timeout=15000)
            confirm=page.get_by_role("dialog",name="Stadfest avslutning")
            if confirm.is_visible():
                print("ACTA timer confirmation",confirm.inner_text(),flush=True)
                confirm.get_by_role("button",name="Avslutt · resultat",exact=True).click()
            result=page.locator(".gg-acta-direct")
            expect(result).to_be_visible(timeout=15000)
            expect(result.get_by_role("button",name="Lagre økt",exact=True)).to_be_visible()
            expect(result.locator('[data-result-field="scoreRounds"]')).to_have_count(1)
            expect(result.locator('[data-result-field="scoreReps"]')).to_have_count(1)
            result.locator('[data-result-field="scoreRounds"]').fill("2")
            result.locator('[data-result-field="scoreReps"]').fill("1")
            load_panel=result.locator("details.gg-flow-score-load")
            expect(load_panel).to_have_count(1)
            assert load_panel.get_attribute("open") is None, "Optional weight entry should be collapsed"
            load_panel.locator("summary").click()
            expect(load_panel).to_have_attribute("open","")
            result.get_by_label("Kettlebell Swing arbeidsvekt kg",exact=True).fill("16")
            keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
            if keypad.is_visible():
                keypad.get_by_role("button",name="Lukk taltastatur").click()
            result.get_by_role("button",name="60 cm",exact=True).click()
            result.get_by_text("Juster øvingsresultat",exact=True).click()
            result.get_by_role("button",name="Box Elevated Mountain Climber",exact=True).click()
            expect(page.locator(".gg-result-current")).to_be_visible()
            page.get_by_role("button",name="← Tilbake",exact=True).click()
            expect(result.locator('[data-result-field="scoreRounds"]')).to_have_value("2")
            expect(result.locator('[data-result-field="scoreReps"]')).to_have_value("1")
            if not result.get_by_label("Box Elevated Mountain Climber høgd cm",exact=True).is_visible():
                result.locator("details.gg-flow-score-load > summary").click()
            expect(result.get_by_label("Box Elevated Mountain Climber høgd cm",exact=True)).to_have_value("60")
            if result.locator('[data-result-field="confirmEmom"]').is_visible():
                result.locator('[data-result-field="confirmEmom"]').check()
            check(page,"acta-direct-score",w,h)
            result.get_by_role("button",name="Lagre økt",exact=True).click()
            page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===1",timeout=15000)
            payload=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes'))[0].payload")
            assert payload["score_rounds"]==2 and payload["score_reps"]==1,payload
            rows={e["exercise_name"]:e for e in payload["exercises"]}
            assert rows["Kettlebell Swing"]["sets"][0]["load_kg"]==16, ("working weight", rows["Kettlebell Swing"])
            assert rows["Box Elevated Mountain Climber"]["sets"][0]["height_cm"]==60, ("height", rows["Box Elevated Mountain Climber"])
            assert "Coach-instruksjon" not in payload["note"], ("note",payload["note"])
            assert not payload["result_data"].get("pr_victories"), ("unverified PR",payload["result_data"].get("pr_victories"))
            assert page.evaluate("Number(localStorage.getItem('gg.audit.frontdienst.attempts'))")==1, "duplicate save attempt"
            assert not errors,errors
        except Exception as error:
            failures.append(f"acta-direct {w}x{h}: {type(error).__name__}: {error}")
            print(traceback.format_exc(),flush=True)
            if page:
                print("ACTA diagnostic:",page.locator("body").inner_text()[:3000],flush=True)
        finally:
            if page:page.close()
            ctx.close()
    # KLEINWERK practical CRUD and filtering with an isolated, stateful backend.
    for w,h in [(320,568),(390,844),(844,390),(1440,900)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,device_scale_factor=1,locale="nn-NO",timezone_id="Europe/Oslo",color_scheme="dark")
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page=None
        try:
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-admin&screen=admin-calendar")
            page.get_by_role("button",name="Legg til",exact=True).first.tap()
            page.get_by_role("dialog",name="Legg til på vald dato").get_by_role("button",name="Anna avtale").tap()
            form=page.get_by_role("dialog",name="Ny avtale")
            form.get_by_label("Tittel").fill("KLEINWERK prøve")
            start=form.locator('input[type=datetime-local]').first
            value=start.input_value()[:10]
            start.fill(value+"T10:00")
            form.get_by_role("group",name="Varigheit i minutt").get_by_role("button",name="45",exact=True).tap()
            assert form.locator('input[type=datetime-local]').last.input_value()==value+"T10:45"
            start.fill(value+"T11:15")
            assert form.locator('input[type=datetime-local]').last.input_value()==value+"T12:00"
            check(page,"kleinwerk-calendar-duration",w,h)
            form.get_by_role("button",name="Opprett avtale",exact=True).tap()
            form.wait_for(state="hidden")
            page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.rows')||'[]').length===1",timeout=10000)
            page.locator(".calendar-selected-day .calendar-agenda-event").filter(has_text="KLEINWERK prøve").first.tap()
            edit=page.get_by_role("dialog",name="Rediger avtale")
            edit.locator('input[type=datetime-local]').first.fill(value+"T13:00")
            edit.get_by_role("button",name="Lagre endring").tap()
            edit.wait_for(state="hidden")
            page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.rows')||'[]').length===1",timeout=10000)
            page.locator(".calendar-selected-day .calendar-agenda-event").filter(has_text="KLEINWERK prøve").first.tap()
            assert edit.locator('input[type=datetime-local]').last.input_value()==value+"T13:45"
            edit.get_by_role("button",name="Slett",exact=True).tap()
            confirm=page.get_by_role("alertdialog")
            confirm.get_by_role("button",name="Avbryt").tap()
            assert edit.is_visible()
            page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.rows')||'[]').length===1",timeout=10000)
            edit.get_by_role("button",name="Slett",exact=True).tap()
            confirm.get_by_role("button",name="Slett avtale").tap()
            edit.wait_for(state="hidden")
            page.wait_for_function("sessionStorage.getItem('gg.audit.admin-calendar.rows')!==null && JSON.parse(sessionStorage.getItem('gg.audit.admin-calendar.rows')).length===0",timeout=10000)
            assert not errors,errors
            page.close()
            page,errors=open_page(ctx,"/ui-audit.html?scenario=audit-member&screen=frequency-journey")
            freq=page.get_by_role("region",name="Øvingsfrekvens")
            freq.get_by_role("button",name="Utført",exact=True).tap()
            freq.get_by_label("Søk etter øving").fill("snatch")
            assert freq.locator(".gg-frequency-toggle").count()==1
            freq.locator(".gg-frequency-toggle").first.tap()
            freq.get_by_role("button",name="Teknikkøkt",exact=False).tap()
            assert page.get_by_label("Opna resultat").inner_text()=="audit-snatch"
            check(page,"kleinwerk-frequency",w,h)
            freq.get_by_role("button",name="Planlagt",exact=True).tap()
            assert freq.locator(".gg-frequency-toggle").count()==0
            assert not errors,errors
        except Exception as exc:
            failures.append(f"KLEINWERK {w}x{h}: {type(exc).__name__}: {exc}")
            print(traceback.format_exc(),flush=True)
        finally:
            ctx.close()
    for w,h in sizes:
        context=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,device_scale_factor=1,locale="nn-NO",timezone_id="Europe/Oslo",color_scheme="dark",reduced_motion="reduce")
        context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE) else route.abort())
        for screen in ["flow","card","builder","pt","pt-workbench","pt-schedule","plan","select","acta","picker","picker-journey","assign","member-calendar"]:
            page=None
            try:
                page,errors=open_page(context,f"/ui-audit.html?scenario={'audit-member-calendar' if screen=='member-calendar' else 'audit-pt-schedule' if screen=='pt-schedule' else 'audit-pt-plan' if screen in ('pt','pt-workbench') else 'audit-admin' if screen in ('builder','assign') else 'audit-member'}&screen={'pt' if screen=='pt-schedule' else screen}")
                check(page,screen,w,h)
                if screen=="flow":
                    field=page.get_by_role("textbox",name="Arbeidsvekt kg")
                    field.fill("12.5")
                    expect(field).to_have_value("12.5")
                    keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
                    expect(keypad).to_have_count(0)
                    page.get_by_role("button",name="Bruk eige taltastatur",exact=True).tap()
                    field.tap()
                    keypad.wait_for()
                    for key in ["1","2",",","5"]: keypad.get_by_role("button",name=key,exact=True).tap()
                    assert field.input_value()=="12.5",field.input_value()
                    keypad.get_by_role("button",name="Neste talfelt").tap()
                    keypad.get_by_role("button",name="8",exact=True).tap()
                    assert page.get_by_role("textbox",name="Repetisjonar").input_value()=="8"
                    check(page,"flow-keypad",w,h)
                    keypad.get_by_role("button",name="Lukk taltastatur").tap()
                    page.get_by_role("button",name="Forkast økta").tap()
                    dialog=page.get_by_role("alertdialog")
                    dialog.wait_for()
                    box=dialog.bounding_box()
                    assert box["x"]>=-1 and box["x"]+box["width"]<=w+1
                    check(page,"flow-confirm",w,h)
                    dialog.get_by_role("button",name="Avbryt").tap()
                if screen=="picker-journey":
                    picker=page.locator(".wod-picker")
                    picker.locator(".wod-picker-option").first.tap()
                    save=picker.get_by_role("button",name="Bruk val (1)",exact=True)
                    # Two synchronous taps must never create two writes.
                    save.evaluate("(el)=>{el.click();el.click()}")
                    picker.get_by_role("alert").get_by_text("Isolert lagringsfeil").wait_for()
                    assert page.get_by_label("Lagringsforsøk").inner_text()=="1"
                    assert picker.locator(".wod-picker-option").first.get_attribute("aria-pressed")=="true"
                    check(page,"picker-journey-error",w,h)
                    page.get_by_role("button",name="Simuler utilgjengeleg WOD").tap()
                    assert save.is_disabled()
                    picker.get_by_role("button",name="Fjern utilgjengelege").tap()
                    assert picker.get_by_role("button",name="Bruk val (0)",exact=True).is_disabled()
                    picker.locator(".wod-picker-option").first.tap()
                    page.get_by_role("button",name="Tillat lagring").tap()
                    save.tap()
                    page.wait_for_function("document.querySelector('output[aria-label=\"Lagra val\"]').textContent==='audit-wod-2'")
                    assert page.get_by_label("Lagringsforsøk").inner_text()=="2"
                    check(page,"picker-journey-recovered",w,h)
                if screen=="card":
                    time=page.locator(".gg-wod-part-top > .gg-klar-card-value").first
                    expect(time).to_have_text("8:00")
                    assert time.evaluate("(el)=>getComputedStyle(el).whiteSpace")=="nowrap"
                    assert time.bounding_box()["height"]<=56, time.bounding_box()
                    row=page.locator(".gg-wod-part .gg-wod-movement").first
                    name=row.locator(".gg-wod-movement-name").bounding_box()
                    dose=row.locator(".gg-klar-card-value").bounding_box()
                    assert name and dose and dose["x"]>=name["x"]+name["width"]-1,(w,h,name,dose)
                    assert abs((name["y"]+name["height"]/2)-(dose["y"]+dose["height"]/2))<=4,(w,h,name,dose)
                    page.get_by_role("button",name="Dosering",exact=True).tap()
                    check(page,"card-dose",w,h)
                if screen=="builder":
                    assert page.get_by_role("button",name="Samansett økt",exact=True).count()==0
                    if not page.get_by_role("button",name="Chipper",exact=True).count(): page.get_by_role("button",name="Fleire format",exact=True).tap()
                    page.get_by_role("button",name="Chipper",exact=True).tap()
                    # The compact workspace replaces the redundant heading with
                    # the existing editable WOD name; verify its real behavior.
                    header=page.locator(".gg-workspace-header")
                    name_field=header.get_by_role("textbox",name="WOD-namn",exact=True)
                    expect(page.get_by_role("textbox",name="WOD-namn",exact=True)).to_have_count(1)
                    expect(name_field).to_be_visible()
                    assert name_field.is_editable()
                    assert name_field.evaluate("(el)=>el.form?.matches('form.admin-create-form')") is True
                    header.get_by_role("button",name="Endra namn",exact=True).tap()
                    expect(name_field).to_be_focused()
                    expect(header.get_by_role("button",name="Foreslå namn",exact=True)).to_be_visible()
                    name_field.fill("Audit · kompakt WOD")
                    name_field.press("Enter")
                    expect(name_field).to_have_value("Audit · kompakt WOD")
                    page.get_by_role("button",name="Vis hurtigval",exact=True).tap()
                    page.get_by_role("button",name="15",exact=True).tap()
                    expect(page.get_by_role("button",name="Vis hurtigval",exact=True)).to_have_attribute("aria-expanded","false")
                    page.get_by_role("button",name="Vis hurtigval",exact=True).tap()
                    expect(page.get_by_role("button",name="15",exact=True)).to_have_attribute("aria-pressed","true")
                    page.get_by_role("button",name="Skjul hurtigval",exact=True).tap()
                    rail=page.get_by_role("navigation",name="Delar i WOD-en")
                    active_part=rail.get_by_role("button",name="Del A · Chipper",exact=True)
                    expect(active_part).to_be_visible()
                    expect(active_part).to_contain_text("15:00")
                    expect(active_part).to_have_attribute("aria-pressed","true")
                    assert rail.evaluate("(el)=>getComputedStyle(el).flexDirection")=="row"
                    expect(page.get_by_role("button",name="Legg til øving",exact=True)).to_be_visible()
                    assert page.get_by_role("button",name="Sjå WOD",exact=True).is_disabled()
                    check(page,"architect-overview",w,h)
                    # Construct a complex from ordinary exercises, then undo without mutating the remaining WOD.
                    page.get_by_role("button",name="WOD-handlingar",exact=True).tap()
                    extras=page.get_by_role("region",name="Neste WOD-del").locator("details.gg-wod-extra-actions")
                    extras.locator("summary").first.tap()
                    extras.get_by_role("button",name="Legg til kompleks",exact=True).tap()
                    composer=page.get_by_role("dialog",name="Lag eige kompleks",exact=True)
                    choices=composer.locator(".gg-lean-complex-results button")
                    expect(choices.first).to_be_visible()
                    choices.first.tap()
                    choices.nth(1).tap()
                    reps=composer.get_by_role("textbox",name="Reps 1",exact=True)
                    add_complex=composer.get_by_role("button",name="Legg til kompleks · 2 øvingar",exact=True)
                    reps.fill("0")
                    expect(reps).to_have_attribute("aria-invalid","true")
                    expect(add_complex).to_be_disabled()
                    reps.fill("12")
                    expect(add_complex).to_be_enabled()
                    composer.get_by_role("button",name="Færre reps 1",exact=True).tap()
                    expect(reps).to_have_value("11")
                    composer.get_by_role("button",name="Flytt ned 1",exact=True).tap()
                    expect(composer.get_by_role("textbox",name="Reps 2",exact=True)).to_have_value("11")
                    composer.get_by_role("button",name="Flytt opp 2",exact=True).tap()
                    expect(reps).to_have_value("11")
                    reps.fill("2")
                    expect(reps).to_have_value("2")
                    composer.get_by_role("button",name="Legg til kompleks · 2 øvingar",exact=True).tap()
                    expect(composer).to_have_count(0)
                    expect(page.locator(".gg-compact-dose-row")).to_have_count(1)
                    expect(page.get_by_role("button",name="Vis hurtigval",exact=True)).to_be_visible()
                    expect(page.locator(".gg-wod-next-part")).to_be_hidden()
                    page.get_by_role("button",name="Angra",exact=True).tap()
                    expect(page.locator(".gg-compact-dose-row")).to_have_count(0)
                    expect(active_part).to_contain_text("Chipper")
                    expect(name_field).to_have_value("Audit · kompakt WOD")

                    if not page.get_by_role("button",name="AMRAP",exact=True).is_visible():
                        page.get_by_role("button",name="Endra format og tid for aktiv del",exact=True).tap()
                    page.get_by_role("button",name="AMRAP",exact=True).tap()
                    page.get_by_role("button",name="WOD-handlingar",exact=True).tap()
                    page.get_by_role("button",name="Samspel",exact=True).tap()
                    panel=page.get_by_role("region",name="Samspel")
                    panel.get_by_role("combobox",name="Samarbeidsmal").select_option("legacy")
                    panel.get_by_role("button",name="Fjern Samspel").wait_for()
                    rule=panel.get_by_role("group",name="Byteregel")
                    expect(rule.get_by_role("button",name="Fullført runde",exact=True)).to_have_attribute("aria-pressed","true")
                    rule.get_by_role("button",name="Manuelt rollebyte",exact=True).tap()
                    expect(rule.get_by_role("button",name="Manuelt rollebyte",exact=True)).to_have_attribute("aria-pressed","true")
                    rule.get_by_role("button",name="Fullført runde",exact=True).tap()
                    count=panel.get_by_role("group",name="Tal utøvarar")
                    count.get_by_role("button",name="4",exact=True).tap()
                    expect(count.get_by_role("button",name="4",exact=True)).to_have_attribute("aria-pressed","true")
                    assert panel.get_by_role("combobox",name="Tal utøvarar").count()==0
                    panel.get_by_role("checkbox",name="Separate arbeidsstasjonar",exact=False).check()
                    stations=panel.locator("fieldset")
                    assert stations.count()==2
                    station_count=panel.get_by_role("group",name="Tal stasjonar",exact=True)
                    station_count.get_by_role("button",name="3",exact=True).tap()
                    expect(stations).to_have_count(3)
                    station_count.get_by_role("button",name="2",exact=True).tap()
                    expect(stations).to_have_count(2)
                    task=stations.nth(1).get_by_role("group",name="Arbeidsoppgåve",exact=True)
                    metric=stations.nth(1).get_by_role("group",name="Måleeining",exact=True)
                    task.get_by_role("button",name="Sykkel",exact=True).tap()
                    metric.get_by_role("button",name="Kaloriar",exact=True).tap()
                    task.get_by_role("button",name="Sykkel",exact=True).tap()
                    expect(metric.get_by_role("button",name="Kaloriar",exact=True)).to_have_attribute("aria-pressed","true")
                    station_count.get_by_role("button",name="2",exact=True).tap()
                    expect(metric.get_by_role("button",name="Kaloriar",exact=True)).to_have_attribute("aria-pressed","true")
                    panel.get_by_label("Tilgjengeleg · Romaskin",exact=True).fill("1")
                    panel.get_by_label("Tilgjengeleg · Sykkel",exact=True).fill("1")
                    check(page,"architect-samspel",w,h)
                if screen=="builder":
                    direct,direct_errors=open_page(context,"/ui-audit.html?scenario=audit-direct-edit&screen=direct-edit")
                    try:
                        card=direct.get_by_role("dialog",name="WOD-kort: Introkurs 4 · redigeringsprøve")
                        expect(card).to_be_visible(timeout=15000)
                        card.get_by_role("button",name="Rediger WOD",exact=True).tap()
                        expect(card).to_have_count(0)
                        nav=direct.get_by_role("navigation",name="Trinn i WOD-byggaren")
                        expect(nav).to_be_visible(timeout=15000)
                        parts=direct.get_by_role("navigation",name="Delar i WOD-en")
                        expect(parts.locator(".gg-part-chip")).to_have_count(2)
                        expect(direct.locator(".gg-direct-part")).to_have_count(0)
                        expect(direct.get_by_role("button",name="Lagre endringar",exact=True)).to_have_count(0)
                        def activate_row(name):
                            row=direct.locator(".gg-compact-dose-row").filter(has=direct.get_by_role("button",name="Juster øving: "+name,exact=True))
                            if not row.count():
                                for part in parts.locator(".gg-part-chip > button:first-child").all():
                                    part.tap()
                                    if row.count():
                                        break
                            expect(row).to_have_count(1)
                            expect(row).to_be_visible()
                            return row
                        row=activate_row("Row")
                        minutes=row.get_by_role("textbox",name="Row · RX · Minutt",exact=True)
                        expect(minutes).to_have_value("4")
                        minutes.fill("5")
                        minutes.press("Enter")
                        expect(minutes).to_have_value("5")
                        row.get_by_role("button",name="Juster øving: Row",exact=True).tap()
                        panel=direct.get_by_role("dialog",name="Dosering · Row",exact=True)
                        expect(panel).to_be_visible()
                        expect(panel.get_by_text("Alternativ øving · same tid",exact=True)).to_be_visible()
                        panel.get_by_role("button",name="Ferdig",exact=True).tap()
                        expect(minutes).to_have_value("5")
                        squat=activate_row("Front squat")
                        squat.get_by_role("button",name="Juster øving: Front squat",exact=True).tap()
                        detail=direct.get_by_role("dialog",name="Dosering · Front squat")
                        expect(detail).to_be_visible()
                        sets=detail.get_by_label("Sett",exact=True)
                        sets.fill("3")
                        expect(sets).to_have_value("3")
                        percent=detail.get_by_role("textbox",name="% av 1RM",exact=True)
                        percent.fill("70")
                        percent.press("Enter")
                        expect(percent).to_have_value("70")
                        rir=detail.get_by_role("textbox",name="RIR",exact=True)
                        rir.fill("2-4")
                        rir.press("Enter")
                        expect(rir).to_have_value("2-4")
                        detail.get_by_role("button",name="Ferdig",exact=True).tap()
                        expect(detail).to_have_count(0)
                        shoulder=activate_row("Shoulder pass-through")
                        reps=shoulder.get_by_role("textbox",name="Shoulder pass-through · RX · Reps",exact=True)
                        expect(reps).to_have_value("6")
                        for value in ("7","8"):
                            reps.fill(value)
                            reps.press("Enter")
                            expect(reps).to_have_value(value)
                        shoulder.get_by_role("button",name="Juster øving: Shoulder pass-through",exact=True).tap()
                        detail=direct.get_by_role("dialog",name="Dosering · Shoulder pass-through")
                        extra=detail.locator("details.gg-focus-details")
                        expect(extra).to_be_visible()
                        if extra.get_attribute("open") is None:
                            extra.locator(":scope > summary").tap()
                        expect(extra).to_have_attribute("open","")
                        instruction=extra.locator(".wizard-dose-instruction textarea")
                        expect(instruction).to_be_visible()
                        instruction.fill("Kontrollert rørsle")
                        expect(instruction).to_have_value("Kontrollert rørsle")
                        detail.get_by_role("button",name="Ferdig",exact=True).tap()
                        expect(detail).to_have_count(0)
                        shoulder.get_by_role("button",name="Juster øving: Shoulder pass-through",exact=True).tap()
                        expect(detail).to_be_visible()
                        if extra.get_attribute("open") is None:
                            extra.locator(":scope > summary").tap()
                        expect(extra).to_have_attribute("open","")
                        expect(instruction).to_be_visible()
                        expect(instruction).to_have_value("Kontrollert rørsle")
                        detail.get_by_role("button",name="Ferdig",exact=True).tap()
                        expect(detail).to_have_count(0)
                        # The rail must retain a real, unobstructed touch surface
                        # after the native dose dialog returns focus to the workspace.
                        rail=direct.locator(".gg-workspace-partline > .gg-logical-parts")
                        commands=direct.locator(".gg-workspace-partline > .gg-part-commands")
                        expect(rail).to_be_visible()
                        expect(commands).to_be_visible()
                        rail_box=rail.bounding_box()
                        command_box=commands.bounding_box()
                        assert rail_box["height"]>=54,(w,h,rail_box)
                        # Compact layout may place commands alongside or beneath the rail.
                        # Verify actual touch targets and no intersection in either layout.
                        assert (rail_box["x"]+rail_box["width"]<=command_box["x"]+1 or
                                rail_box["y"]+rail_box["height"]<=command_box["y"]+1),(w,h,rail_box,command_box)
                        for command in commands.get_by_role("button").all():
                            if command.is_visible():
                                box=command.bounding_box()
                                assert box["width"]>=43 and box["height"]>=43,(w,h,box)
                        for part in rail.locator(".gg-part-chip > button:first-child").all():
                            box=part.bounding_box()
                            assert box["width"]>=43 and box["height"]>=53,(w,h,box)
                            part.tap()
                            expect(part).to_have_attribute("aria-pressed","true")
                        complex_row=direct.locator(".gg-compact-dose-row").filter(has=direct.get_by_role("textbox",name=re.compile(" · RX · Syklusar$")))
                        if not complex_row.count():
                            for part in parts.locator(".gg-part-chip > button:first-child").all():
                                part.tap()
                                if complex_row.count():
                                    break
                        expect(complex_row.first).to_be_visible()
                        name=complex_row.first.locator(".gg-exercise-identity")
                        dose=complex_row.first.locator(".gg-compact-dose-values")
                        assert name.bounding_box()["width"]>=75,(w,h,name.bounding_box())
                        assert dose.bounding_box()["y"]>=name.bounding_box()["y"]+name.bounding_box()["height"]-1
                        check_builder_geometry(direct,"unified-complex-layout",w,h)
                        check(direct,"unified-direct-edit",w,h)
                        first=direct.locator(".gg-compact-dose-row").first
                        first.get_by_role("button",name=re.compile("^Handlingar for")).tap()
                        actions=direct.get_by_role("dialog",name="Øvingshandlingar",exact=True)
                        expect(actions).to_be_visible()
                        expect(actions.get_by_role("button",name="Flytt opp",exact=True)).to_have_count(0)
                        actions.get_by_role("button",name="Lukk",exact=True).tap()
                        activate_row("Row")
                        direct.get_by_role("button",name="Legg til øving",exact=True).tap()
                        picker=direct.get_by_role("region",name="Vel øvingar til WOD")
                        search=picker.get_by_role("searchbox",name="Finn øving")
                        search.fill("zzzz_no_match")
                        expect(picker.get_by_text("Ingen øvingar treff søket.",exact=True)).to_be_visible()
                        search.fill("Row")
                        # On phones the native search keyboard intentionally
                        # hides the filter toolbar until the user closes it.
                        picker.get_by_role("button",name="Lukk tastatur",exact=True).tap()
                        equipment=picker.locator(".gg-ce-equipment-toggle")
                        expect(equipment).to_be_visible()
                        expect(equipment).to_have_attribute("aria-pressed","false")
                        equipment.tap()
                        expect(equipment).to_have_attribute("aria-expanded","true")
                        picker.get_by_role("group",name="Vel utstyr").get_by_role("button",name="Romaskin",exact=True).tap()
                        expect(equipment).to_have_attribute("aria-pressed","true")
                        expect(equipment).to_contain_text("Romaskin")
                        expect(equipment).to_have_attribute("aria-expanded","false")
                        # The catalogue may contain similarly named records.
                        # Re-add the exact record already selected in this part.
                        # The has locator is relative to the card, not the picker region.
                        picked_row=picker.locator(".wod-exercise-card.is-picked").filter(has=direct.get_by_role("button",name="Rediger Row",exact=True))
                        expect(picked_row).to_have_count(1)
                        add_row=picked_row.get_by_role("button",name="Legg til Row på nytt. Vald 1 gonger.",exact=True)
                        expect(add_row).to_be_visible()
                        check_builder_geometry(direct,"unified-edit-picker",w,h)
                        direct.wait_for_timeout(700)
                        add_row.tap()
                        expect(picked_row.get_by_role("button",name="Legg til Row på nytt. Vald 2 gonger.",exact=True)).to_be_visible()
                        picker.locator(".wod-library-ok-top").tap()
                        expect(direct.locator(".gg-compact-dose-row").filter(has=direct.get_by_role("button",name="Juster øving: Row",exact=True))).to_have_count(2)
                        direct.get_by_role("button",name="Sjå WOD",exact=True).tap()
                        review=direct.get_by_role("region",name="Gjennomgang av WOD")
                        expect(review.locator(".gg-review-part")).to_have_count(2)
                        expect(review).to_contain_text("8 reps")
                        expect(direct.get_by_role("button",name="Lagre endringar",exact=True)).to_be_visible()
                        check(direct,"unified-direct-review",w,h)
                        assert not direct_errors,direct_errors
                    finally:
                        direct.close()
                    warm, warm_errors=open_page(context,"/ui-audit.html?scenario=audit-builder-warmup&screen=builder")
                    try:
                        assert warm.get_by_text("BENCHMARK COLLECTION",exact=True).count()==0
                        if not warm.get_by_role("button",name="Chipper",exact=True).count(): warm.get_by_role("button",name="Fleire format",exact=True).tap()
                        warm.get_by_role("button",name="Chipper",exact=True).tap()
                        expect(warm.get_by_role("button",name="Legg til øving",exact=True)).to_be_visible()
                        warm.get_by_role("button",name="WOD-handlingar",exact=True).tap()
                        warm.get_by_role("region",name="Neste WOD-del").locator("details.gg-wod-extra-actions > summary").tap()
                        warm.get_by_role("button",name="Hent oppvarming",exact=True).tap()
                        lib=warm.get_by_role("dialog",name="Vel lagra oppvarming")
                        lib.get_by_role("button",name="Info om Blitz Herz").tap()
                        assert lib.locator("li").count()==9
                        lib.get_by_role("button",name="Blitz Herz",exact=True).tap()
                        parts=warm.get_by_role("navigation",name="Delar i WOD-en")
                        assert parts.locator(".gg-part-chip").count()==2
                        parts.get_by_role("button",name="Del A · Chipper",exact=True).tap()
                        warm.get_by_role("button",name="Rediger del A",exact=True).tap()
                        settings=warm.get_by_role("dialog",name="Format og tid for øktdelen")
                        expect(settings.get_by_text("Format · Chipper",exact=True)).to_be_visible()
                        settings.get_by_role("button",name="Vis hurtigval",exact=True).tap()
                        settings.get_by_role("button",name="15",exact=True).tap()
                        expect(settings.get_by_role("button",name="Vis hurtigval",exact=True)).to_have_attribute("aria-expanded","false")
                        settings.get_by_role("button",name="Vis hurtigval",exact=True).tap()
                        expect(settings.get_by_role("button",name="15",exact=True)).to_have_attribute("aria-pressed","true")
                        settings.get_by_role("button",name="Skjul hurtigval",exact=True).tap()
                        settings.get_by_text("Gjennomføring, resultat og instruksjon",exact=True).tap()
                        collaboration=settings.get_by_role("combobox",name="Treningsform",exact=True)
                        expect(collaboration).to_have_value("solo")
                        collaboration.select_option("together")
                        expect(collaboration).to_have_value("together")
                        instruction=settings.get_by_role("textbox",name="Instruksjon (valfri)",exact=True)
                        instruction.fill("Byt etter avtale. Air squat og push-ups i pausa.")
                        expect(instruction).to_have_value("Byt etter avtale. Air squat og push-ups i pausa.")
                        expect(settings.get_by_role("combobox",name="Resultat for øktdelen")).to_have_value("auto")
                        settings.get_by_role("button",name="Ferdig",exact=True).tap()
                        assert "Saman · same øvingar" in parts.inner_text(), parts.inner_text()
                        assert "Saman · same øvingar" not in parts.locator(".gg-part-chip").first.inner_text()
                        warm.get_by_role("button",name="Rediger del A",exact=True).tap()
                        settings.get_by_text("Gjennomføring, resultat og instruksjon",exact=True).tap()
                        expect(settings.get_by_role("combobox",name="Treningsform",exact=True)).to_have_value("together")
                        expect(settings.get_by_role("textbox",name="Instruksjon (valfri)",exact=True)).to_have_value("Byt etter avtale. Air squat og push-ups i pausa.")
                        settings.get_by_role("button",name="Ferdig",exact=True).tap()
                        # Real regression: warmup label cannot collapse into a one-character column.
                        for chip in parts.locator(".gg-part-chip").all():
                            name=chip.locator("button").first.locator(":scope > span")
                            assert name.bounding_box()["width"]>=75, (w,h,chip.inner_text(),name.bounding_box())
                            assert chip.bounding_box()["height"]<=120, (w,h,chip.inner_text(),chip.bounding_box())
                        first,second=parts.locator(".gg-part-chip").all()[:2]
                        a,b=first.bounding_box(),second.bounding_box()
                        assert b["y"]>=a["y"]+a["height"]-1 or b["x"]>=a["x"]+a["width"]-1, (a,b)
                        check(warm,"warmup-chipper-part-layout",w,h)
                        check_builder_geometry(warm,"warmup-before-exercise-library",w,h)
                        warm.get_by_role("button",name="Legg til øving",exact=True).tap()
                        picker=warm.get_by_role("region",name="Vel øvingar til WOD")
                        assert "Del A" in picker.locator(".gg-picker-part-context").inner_text()
                        assert picker.locator(".gg-composite-active-picker").count()==0
                        picker.locator(".wod-add-button").first.wait_for()
                        check_builder_geometry(warm,"warmup-exercise-library-geometry",w,h)
                        # Open actual exercise descriptions in a constrained scrolling
                        # catalogue, rather than only checking the collapsed list.
                        rows=picker.locator(".wod-exercise-grid>.wod-exercise-card")
                        assert rows.count()>=6
                        def assert_exercise_cards_do_not_overlap():
                            problems=rows.evaluate_all("""cards=>{
                              const issues=[];
                              for(let i=0;i<cards.length;i++){
                                const card=cards[i],r=card.getBoundingClientRect(),next=cards[i+1]?.getBoundingClientRect();
                                if(next&&next.top<r.bottom-1)issues.push({kind:'adjacent rows overlap',i,r:r.toJSON(),next:next.toJSON()});
                                for(const child of card.querySelectorAll('.gg-picker-name,.wod-add-button,details[open],details[open] .gg-motion-detail__preview,details[open]>p')){
                                  const b=child.getBoundingClientRect();
                                  if(b.width&&b.height&&(b.top<r.top-1||b.bottom>r.bottom+1||b.left<r.left-1||b.right>r.right+1))issues.push({kind:'content outside card',i,text:child.textContent.slice(0,60),card:r.toJSON(),child:b.toJSON()});
                                }
                              }
                              return issues;
                            }""")
                            assert not problems,(w,h,problems[:5])
                        assert_exercise_cards_do_not_overlap()
                        first_detail=rows.nth(1).locator("details.gg-picker-exercise-info")
                        second_detail=rows.nth(2).locator("details.gg-picker-exercise-info")
                        first_height=rows.nth(1).bounding_box()["height"]
                        first_detail.locator("summary").tap()
                        expect(first_detail).to_have_attribute("open","")
                        assert rows.nth(1).bounding_box()["height"]>first_height+30
                        assert_exercise_cards_do_not_overlap()
                        check_builder_geometry(warm,"exercise-info-expanded",w,h)
                        second_detail.locator("summary").tap()
                        expect(second_detail).to_have_attribute("open","")
                        assert first_detail.get_attribute("open") is None
                        assert_exercise_cards_do_not_overlap()
                        check(warm,"exercise-info-next-expanded",w,h)
                        second_detail.locator("summary").tap()
                        assert second_detail.get_attribute("open") is None
                        assert_exercise_cards_do_not_overlap()
                        for i in range(6):
                            picker.locator(".wod-add-button").nth(i).tap()
                        picker.locator(".wod-library-ok-top").tap()
                        assert warm.locator(".gg-compact-dose-row").count()==6
                        check_builder_geometry(warm,"warmup-exercises-added-geometry",w,h)
                        # Direct edit must expose the numeric keys immediately, even
                        # with six exercises and a constrained portrait viewport.
                        inline=warm.locator(".gg-compact-dose-row .gg-inline-dose-input").first
                        expect(inline).to_be_visible()
                        cell=inline.locator("..")
                        height_before=cell.bounding_box()["height"]
                        inline.fill("")
                        inline.focus()
                        expect(inline).to_be_focused()
                        inline.fill("7")
                        inline.press("Enter")
                        assert abs(cell.bounding_box()["height"]-height_before)<1,(w,h,cell.bounding_box())
                        assert cell.locator(".gg-floating-label").is_visible()
                        expect(inline).to_have_value("7")
                        expect(warm.get_by_role("group",name="Dosering · talpanel")).to_have_count(0)
                        warm.locator("details.gg-level-options > summary").tap()
                        warm.get_by_role("button",name="Bruk eige tastatur",exact=True).tap()
                        rep=warm.locator(".gg-compact-dose-row .gg-compact-cell").filter(has=warm.get_by_text("Reps",exact=True)).first.locator("button")
                        expect(rep).to_be_visible()
                        rep.tap()
                        panel=warm.get_by_role("group",name="Dosering · talpanel")
                        expect(panel).to_be_visible()
                        pb=panel.bounding_box()
                        assert pb["y"]>=-1 and pb["y"]+pb["height"]<=h+1,(w,h,pb)
                        panel.get_by_role("button",name="7",exact=True).tap()
                        expect(rep).to_have_text("7")
                        panel.get_by_role("button",name="Lukk tastatur").tap()
                        expect(panel).to_have_count(0)
                        expect(rep).to_have_text("7")
                        warm.locator(".gg-compact-dose-row").first.scroll_into_view_if_needed()
                        if 390<=w<=430 and h>=800:
                            row=warm.locator(".gg-compact-dose-row").first
                            assert row.bounding_box()["y"]+row.bounding_box()["height"]<=h+1, "First dose row must fit initial portrait workspace"
                            expect(warm.locator(".gg-wod-next-part")).to_be_hidden()
                            assert warm.locator(".gg-workspace-save-actions").bounding_box()["y"]>=row.bounding_box()["y"], "Review must follow dosage"

                        expect(parts.locator(".gg-part-chip > button[aria-pressed=true]").first).to_have_attribute("aria-label",re.compile("^Del A · "))
                        assert warm.get_by_role("button",name="Legg til øving",exact=True).count()==1
                        assert warm.get_by_text("Legg til øving i del 4",exact=True).count()==0
                        assert warm.locator(".gg-composite-block").get_attribute("open") is None
                        warm.get_by_role("button",name="Del 0 · Blitz Herz",exact=True).tap()
                        expect(parts.locator(".gg-part-chip > button[aria-pressed=true]").first).to_have_attribute("aria-label",re.compile("^Del 0 · "))
                        assert warm.locator(".gg-compact-dose-row").count()==9
                        assert warm.locator(".wod-selected-list").count()==0
                        assert warm.locator(".gg-compact-dose-row").count()==9
                        assert parts.is_visible(), "Delveljar must remain visible in dosage"
                        warm.get_by_role("button",name="Del A · Chipper",exact=True).tap()
                        assert warm.locator(".gg-compact-dose-row").count()==6
                        warm.get_by_role("button",name="Ny øktdel",exact=True).tap()
                        warm.get_by_role("region",name="Oppsett for aktiv del").get_by_role("button",name="AMRAP",exact=True).tap()
                        assert warm.get_by_role("dialog",name="Format og tid for øktdelen").count()==0
                        active_setup=warm.get_by_role("region",name="Oppsett for aktiv del")
                        active_setup.get_by_label("Øktlengd (min)",exact=True).fill("5")
                        assert [s.split()[0] for s in parts.locator(".gg-part-chip > button:first-child > b").all_text_contents()]==["0","A","B"]
                        assert "AMRAP" in parts.locator(".gg-part-chip").last.inner_text() and "5:00" in parts.locator(".gg-part-chip").last.inner_text(), parts.inner_text()
                        expect(parts.locator(".gg-part-chip > button[aria-pressed=true]").first).to_have_attribute("aria-label",re.compile("^Del B · "))
                        warm.get_by_role("button",name="Legg til øving",exact=True).tap()
                        assert "Del B" in picker.locator(".gg-picker-part-context").inner_text()
                        # Two quick taps select once. Only the explicit + adds a copy.
                        picker.locator(".gg-picker-name").first.dblclick(delay=25)
                        assert "1 valde" in picker.locator(".wod-library-ok-top").inner_text()
                        warm.wait_for_timeout(700)
                        picker.locator(".wod-exercise-card.is-picked .wod-add-button").first.tap()
                        assert "2 valde" in picker.locator(".wod-library-ok-top").inner_text()
                        picker.locator(".gg-pick-count button").tap()
                        expect(picker.locator(".wod-library-ok-top")).to_contain_text("1 valde")
                        picker.get_by_role("button",name="Angra siste val",exact=True).tap()
                        expect(picker.locator(".wod-library-ok-top")).to_contain_text("2 valde")
                        picker.locator(".wod-library-ok-top").tap()
                        assert warm.locator(".gg-compact-dose-row").count()==2
                        row=warm.locator(".gg-compact-dose-row").last
                        dose_button=row.get_by_role("button",name="Juster øving:",exact=False)
                        action_button=row.get_by_role("button",name="Handlingar for",exact=False)
                        for control in (dose_button,action_button):
                            expect(control).to_be_visible()
                            box=control.bounding_box()
                            assert box["width"]>=43 and box["height"]>=43, (w,h,box)
                        a,b=dose_button.bounding_box(),action_button.bounding_box()
                        assert a["x"]+a["width"]<=b["x"]+0.5 or b["x"]+b["width"]<=a["x"]+0.5 or a["y"]+a["height"]<=b["y"]+0.5 or b["y"]+b["height"]<=a["y"]+0.5, (w,h,a,b)
                        dose_button.tap()
                        detail=warm.get_by_role("dialog",name="Dosering ·",exact=False)
                        expect(detail).to_be_visible()
                        expect(detail.locator(".gg-level-row")).to_have_count(1)
                        assert detail.evaluate("(d)=>d.open && d.matches(':modal')")
                        bounds=detail.bounding_box()
                        assert bounds["x"]>=-1 and bounds["y"]>=-1 and bounds["x"]+bounds["width"]<=w+1 and bounds["y"]+bounds["height"]<=h+1, bounds
                        levels=detail.get_by_role("group",name="Rediger doseringsnivå")
                        levels.get_by_role("button",name="Scaled",exact=True).tap()
                        expect(detail.locator(".gg-level-row")).to_have_count(1)
                        expect(levels.get_by_role("button",name="Scaled",exact=True)).to_have_attribute("aria-pressed","true")
                        expect(detail.get_by_role("button",name="Dupliser",exact=True)).to_have_count(0)
                        check(warm,"builder-dose-dialog",w,h)
                        detail.get_by_role("button",name="Ferdig",exact=True).tap()
                        expect(detail).to_have_count(0)
                        expect(warm.locator(".gg-compact-dose-row")).to_have_count(2)
                        row.get_by_role("button",name="Handlingar for",exact=False).tap()
                        actions=warm.get_by_role("dialog",name="Øvingshandlingar",exact=True)
                        expect(actions).to_be_visible()
                        expect(actions.locator("input,select,textarea,.gg-level-row")).to_have_count(0)
                        check(warm,"builder-exercise-actions",w,h)
                        actions.get_by_role("button",name="Dupliser",exact=True).tap()
                        expect(actions).to_have_count(0)
                        expect(warm.locator(".gg-compact-dose-row")).to_have_count(3)
                        warm.get_by_role("button",name="Angra",exact=True).tap()
                        expect(warm.locator(".gg-compact-dose-row")).to_have_count(2)
                        row.get_by_role("button",name="Handlingar for",exact=False).tap()
                        warm.once("dialog",lambda d:d.accept())
                        actions.get_by_role("button",name="Fjern øving",exact=True).tap()
                        expect(actions).to_have_count(0)
                        expect(warm.locator(".gg-compact-dose-row")).to_have_count(1)
                        warm.get_by_role("button",name="Angra",exact=True).tap()
                        expect(warm.locator(".gg-compact-dose-row")).to_have_count(2)
                        warm.get_by_role("button",name="Del A · Chipper",exact=True).tap()
                        assert warm.locator(".gg-compact-dose-row").count()==6
                        expect(parts.locator(".gg-part-chip > button[aria-pressed=true]").first).to_have_attribute("aria-label",re.compile("^Del A · "))
                        check(warm,"builder-del-zero-chipper",w,h)
                        assert not warm_errors,warm_errors
                    finally:
                        warm.close()
                    emom,emom_errors=open_page(context,"/ui-audit.html?scenario=audit-builder-warmup&screen=builder")
                    try:
                        emom.get_by_role("button",name="EMOM",exact=True).tap()
                        emom.get_by_text("Still nøyaktig tid",exact=True).click()
                        emom.get_by_label("Start nytt intervall kvart · minutt",exact=True).fill("1")
                        emom.get_by_label("Sekund",exact=True).fill("30")
                        presets=emom.get_by_role("group",name="Tal intervall · hurtigval",exact=True)
                        presets.get_by_role("button",name="3",exact=True).tap()
                        expect(presets.get_by_role("button",name="3",exact=True)).to_have_attribute("aria-pressed","true")
                        total=emom.locator('.gg-emom-readout')
                        expect(total).to_have_text('4:30 totalt · 3 intervall à 1:30')
                        presets.get_by_role("button",name="8",exact=True).tap()
                        expect(presets.get_by_role("button",name="8",exact=True)).to_have_attribute("aria-pressed","true")
                        expect(total).to_have_text('12:00 totalt · 8 intervall à 1:30')
                        count=emom.get_by_role("spinbutton",name="Tal intervall",exact=True)
                        expect(count).to_have_value("8")
                        count.fill("7")
                        expect(total).to_have_text('10:30 totalt · 7 intervall à 1:30')
                        count.fill("8")
                        expect(emom.get_by_label("Total tid · ekstra sekund",exact=True)).to_have_count(0)
                        expect(emom.get_by_role("button",name="Legg til øving",exact=True)).to_be_visible()
                        emom.get_by_role("button",name="WOD-handlingar",exact=True).tap()
                        emom.get_by_role("region",name="Neste WOD-del").locator("details.gg-wod-extra-actions > summary").tap()
                        emom.get_by_role("button",name="Hent oppvarming",exact=True).tap()
                        emom.get_by_role("dialog",name="Vel lagra oppvarming").get_by_role("button",name="Blitz Herz",exact=True).tap()
                        parts=emom.get_by_role("navigation",name="Delar i WOD-en")
                        expect(parts.locator(".gg-part-chip")).to_have_count(2)
                        assert [s.split()[0] for s in parts.locator(".gg-part-chip > button:first-child > b").all_text_contents()]==["0","A"]
                        parts.get_by_role("button",name="Del A · EMOM",exact=True).tap()
                        emom.get_by_role("button",name="Rediger del A",exact=True).tap()
                        settings=emom.get_by_role("dialog",name="Format og tid for øktdelen")
                        expect(settings.get_by_text("Format · EMOM",exact=True)).to_be_visible()
                        every=settings.get_by_role("textbox",name="Intervall (sek)",exact=True)
                        total=settings.get_by_role("textbox",name="Øktlengd (min)",exact=True)
                        expect(every).to_have_value("90")
                        expect(total).to_have_value("12")
                        expect(settings.get_by_role("textbox",name="Ekstra sekund",exact=True)).to_have_value("0")
                        every.fill("120")
                        every.press("Enter")
                        expect(every).to_have_value("120")
                        expect(total).to_have_value("16")
                        expect(settings.get_by_text("8 intervall · kvart 2:00",exact=True)).to_be_visible()
                        expect(emom.locator(".gg-floating-dose-cell-panel:popover-open")).to_have_count(0)
                        layout=settings.get_by_role("group",name="Øvingsstruktur i EMOM")
                        warmup_choice=layout.get_by_role("button",name="Alle i same intervall",exact=True)
                        emom.once("dialog",lambda d:d.accept())
                        warmup_choice.tap()
                        expect(warmup_choice).to_have_attribute("aria-pressed","true")
                        expect(settings.get_by_text("Alle øvingane i kvart intervall",exact=True)).to_be_visible()
                        emom.once("dialog",lambda d:d.accept())
                        layout.get_by_role("button",name="Byt øving kvar gong",exact=True).tap()
                        expect(layout.get_by_role("button",name="Byt øving kvar gong",exact=True)).to_have_attribute("aria-pressed","true")
                        expect(settings.get_by_text("Éi øving per intervall, i rekkjefølgje",exact=True)).to_be_visible()

                        every.fill("90")
                        every.press("Enter")
                        expect(total).to_have_value("12")
                        settings.get_by_role("button",name="Ferdig",exact=True).tap()
                        emom.get_by_role("button",name="Ny øktdel",exact=True).tap()
                        emom.get_by_role("region",name="Oppsett for aktiv del").get_by_role("button",name="AMRAP",exact=True).tap()
                        assert emom.get_by_role("dialog",name="Format og tid for øktdelen").count()==0
                        emom.get_by_role("region",name="Oppsett for aktiv del").get_by_label("Øktlengd (min)",exact=True).fill("8")
                        assert [s.split()[0] for s in parts.locator(".gg-part-chip > button:first-child > b").all_text_contents()]==["0","A","B"]
                        assert "12:00" in parts.locator(".gg-part-chip").nth(1).inner_text()
                        assert "8:00" in parts.locator(".gg-part-chip").last.inner_text()
                        check(emom,"builder-emom-auto-composite",w,h)
                        assert not emom_errors,emom_errors
                    finally:
                        emom.close()
                if screen=="picker":
                    picker=page.locator(".wod-picker")
                    rows=picker.locator(".wod-picker-option")
                    assert rows.count()==3
                    assert not rows.evaluate_all("""rows=>rows.flatMap((row,i)=>{
                      const box=row.getBoundingClientRect(), main=row.querySelector('.wod-picker-option-main').getBoundingClientRect(), next=rows[i+1]?.getBoundingClientRect();
                      return main.bottom>box.bottom+1||main.top<box.top-1||next&&box.bottom>next.top+1?[row.textContent]:[]
                    })""")
                    rows.nth(1).tap()
                    assert rows.nth(1).get_attribute("aria-pressed")=="true"
                    picker.locator("button.gg-picker-filter-toggle").tap()
                    assert picker.get_by_role("combobox",name="Filtrer på WOD-format").is_visible()
                    check(page,"picker-expanded",w,h)
                if screen=="assign":
                    page.get_by_role("button",name="Tildel WOD",exact=True).tap()
                    sheet=page.get_by_role("dialog",name="Tildel WOD til",exact=False)
                    sheet.wait_for()
                    row=sheet.locator(".pt-wod-library-list > button").first
                    row.wait_for(timeout=15000)
                    assert sheet.locator(".wod-builder-heading").count()==0
                    assign=sheet.get_by_role("button",name="Tildel vald WOD til kunden")
                    assert assign.is_disabled()
                    row.tap()
                    assert assign.is_enabled()
                    check(page,"pt-assign-selected",w,h)
                    sheet.get_by_role("button",name="Lukk tildeling").tap()
                    assert sheet.count()==0
                if screen=="pt-workbench":
                    bench=page.get_by_role("region",name="Neste handling")
                    bench.wait_for(timeout=15000)
                    assert bench.locator("button.primary-button").count()==1
                    assign_action=page.get_by_role("button",name="Tildel økt",exact=True)
                    expect(assign_action).to_have_count(1)
                    expect(assign_action).to_be_visible()
                    assign_action.tap()
                    assign=page.get_by_role("dialog",name="Tildel WOD til",exact=False)
                    assign.wait_for()
                    assert "Demomedlem" in assign.inner_text()
                    check(page,"pt-workbench-assign",w,h)
                    assign.get_by_role("button",name="Lukk tildeling").tap()
                    assert assign.count()==0
                    page.get_by_role("navigation",name="Oppfølging for Demomedlem").get_by_role("button",name="Treningsplan",exact=True).tap()
                    page.locator(".pt-compact-plan").wait_for()
                    page.get_by_role("navigation",name="Oppfølging for Demomedlem").get_by_role("button",name="Oversikt",exact=True).tap()
                    bench.wait_for()
                    assert assign.count()==0
                    check(page,"pt-workbench-return",w,h)
                    nav=page.locator('.gg-pt-direct-nav')
                    tile=nav.get_by_role("button",name="Eigne WOD-ar")
                    for _ in range(2):
                        expect(tile).to_have_count(1)
                        expect(tile.locator('b')).to_have_text('1')
                        nav.get_by_role("button",name="Resultat",exact=True).tap()
                        for _refresh in range(3):
                            page.locator('.ptlh').get_by_text('Oppdater',exact=True).tap()
                            expect(page.locator('.gg-own-client')).to_have_count(0)
                        tile.tap()
                        expect(page.locator('.gg-own-client')).to_have_count(1)
                        expect(page.locator('.gg-own-list article')).to_have_count(1)
                        expect(page.locator('.gg-own-list')).to_contain_text('Eiga testøkt')
                        expect(page.locator('.gg-own-list button')).to_have_count(0)
                    check(page,"pt-own-wods",w,h)
                if screen=="member-calendar":
                    calendar=page.get_by_role("region",name="Min timeplan")
                    calendar.wait_for()
                    expect(calendar.get_by_role("button",name="Veke",exact=True)).to_have_attribute("aria-pressed","true")
                    expect(calendar.locator(".gg-compact-week .gg-week-cell")).to_have_count(7)
                    calendar.get_by_role("button",name="Liste",exact=True).tap()
                    expect(calendar.get_by_role("button",name="Liste",exact=True)).to_have_attribute("aria-pressed","true")
                    agenda=calendar.locator(".gg-cal-agenda, .gg-timeview")
                    expect(agenda).to_have_count(1)
                    # Match the exact event heading, not explanatory text in other cards.
                    ready=agenda.locator("article").filter(has=page.locator("strong").and_(page.get_by_text("Klar programøkt",exact=True)))
                    locked=agenda.locator("article").filter(has=page.locator("strong").and_(page.get_by_text("Låst programøkt",exact=True)))
                    direct=agenda.locator("article").filter(has=page.locator("strong").and_(page.get_by_text("Tildelt kalender-WOD",exact=True)))
                    ready.wait_for()
                    locked.wait_for()
                    direct.wait_for()
                    assert ready.count()==locked.count()==direct.count()==1
                    assert "17:15" in ready.inner_text()
                    assert "18:30" in locked.inner_text()
                    assert "16:30" in direct.inner_text()
                    names=["Tildelt kalender-WOD","Klar programøkt","Låst programøkt"]
                    assert [s for s in agenda.locator("article strong").all_text_contents() if s in names]==names
                    assert locked.get_by_role("button").count()==0
                    assert ready.get_by_role("button",name="Start økt").is_visible()
                    check(page,"member-calendar-ready-locked",w,h)
                    page.evaluate("sessionStorage.setItem('gg.audit.calendar.deny','1')")
                    ready.get_by_role("button",name="Start økt").tap()
                    calendar.get_by_role("alert").wait_for()
                    assert page.get_by_label("Startkontekst").inner_text()==""
                    page.evaluate("sessionStorage.removeItem('gg.audit.calendar.deny')")
                    ready.get_by_role("button",name="Start økt").tap()
                    page.wait_for_function("document.querySelector('output[aria-label=Startkontekst]')?.textContent==='program:calendar-plan-1:demo-wod'")
                    direct.get_by_role("button",name="Opne WOD").tap()
                    assert page.get_by_label("Startkontekst").inner_text()=="assignment:calendar-assignment:demo-wod"
                    assert page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.calendar.rpc'))")==["calendar-plan-1","calendar-plan-1"]
                    check(page,"member-calendar-launch",w,h)
                if screen=="pt-schedule":
                    calendar=page.get_by_role("region",name="Treningskalender")
                    calendar.wait_for()
                    today=calendar.locator(".gg-schedule-day.today")
                    date=today.get_by_role("button",name="Legg til økt",exact=False).get_attribute("aria-label").split()[-1]
                    today.get_by_role("button",name="Legg til økt",exact=False).tap()
                    dialog=page.get_by_role("dialog",name="Tildel WOD til",exact=False)
                    # Actual schedule dialog with app bottom navigation present.
                    assert dialog.evaluate("e=>e.parentElement.parentElement===document.body")
                    rows=dialog.locator(".wod-picker-option")
                    rows.first.wait_for()
                    assert not rows.evaluate_all("""rows=>rows.flatMap((row,i)=>{
                      const box=row.getBoundingClientRect(), main=row.querySelector('.wod-picker-option-main').getBoundingClientRect(), next=rows[i+1]?.getBoundingClientRect();
                      return main.bottom>box.bottom+1||main.top<box.top-1||next&&box.bottom>next.top+1?[row.textContent]:[]
                    })""")
                    assert dialog.get_by_role("button",name="Bruk val (0)",exact=True).is_disabled()
                    rows.first.tap()
                    action=dialog.get_by_role("button",name="Bruk val (1)",exact=True)
                    action.scroll_into_view_if_needed()
                    assert action.evaluate("""e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return y>=0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y))}""")
                    check(page,"pt-schedule-picker-selected",w,h)
                    action.tap()
                    assert dialog.get_by_role("group",name="Tildelingstype").get_by_role("button",name="Treningsplan",exact=True).get_attribute("aria-pressed")=="true"
                    assert dialog.locator('input[type=date]').input_value()==date
                    dialog.locator('input[type=time]').fill("17:15")
                    check(page,"pt-schedule-confirm",w,h)
                    dialog.get_by_role("button",name="Stadfest tildeling").tap()
                    dialog.wait_for(state="hidden",timeout=10000)
                    card=today.locator(".gg-schedule-plan")
                    card.wait_for(timeout=10000)
                    assert "17:15" in card.inner_text()
                    check(page,"pt-schedule-saved",w,h)
                    card.get_by_role("button",name="Flytt",exact=False).tap()
                    move=page.get_by_role("dialog",name="Flytt planøkt")
                    move.locator('input[type=time]').fill("18:30")
                    move.get_by_role("button",name="Lagre tidspunkt").tap()
                    move.wait_for(state="hidden",timeout=10000)
                    page.wait_for_function("document.querySelector('.gg-schedule-day.today .gg-schedule-plan')?.innerText.includes('18:30')")
                    assert today.locator(".gg-schedule-plan").count()==1
                    check(page,"pt-schedule-moved",w,h)
                    today.get_by_role("button",name="Legg til økt",exact=False).tap()
                    dialog.locator(".wod-picker-option").first.tap()
                    dialog.get_by_role("button",name="Bruk val (1)",exact=True).tap()
                    deadline=dialog.get_by_role("group",name="Tildelingstype").get_by_role("button",name="Innan dato",exact=True)
                    deadline.tap()
                    expect(deadline).to_have_attribute("aria-pressed","true")
                    # The same WOD already exists in the customer's plan. Deliberate
                    # repeats require explicit consent; verify the guard before saving.
                    duplicate=dialog.get_by_role("group",name="Mogleg dobbelttildeling")
                    expect(duplicate).to_be_visible()
                    expect(duplicate).to_contain_text("I treningsplanen")
                    repeat=duplicate.get_by_role("checkbox",name="Dette er ei planlagd gjentaking")
                    confirm=dialog.get_by_role("button",name="Stadfest tildeling")
                    expect(repeat).not_to_be_checked()
                    expect(confirm).to_be_disabled()
                    repeat.check()
                    expect(confirm).to_be_enabled()
                    repeat.uncheck()
                    expect(confirm).to_be_disabled()
                    repeat.check()
                    expect(confirm).to_be_enabled()
                    check(page,"pt-schedule-repeat-confirmed",w,h)
                    confirm.tap()
                    dialog.wait_for(state="hidden",timeout=10000)
                    today.locator(".gg-schedule-assignment").wait_for(timeout=10000)
                    assert today.locator(".gg-schedule-plan").count()==1
                    assert "Frist" in today.locator(".gg-schedule-assignment").inner_text()
                    check(page,"pt-schedule-direct",w,h)
                if screen=="pt":
                    card=page.locator(".pt-compact-session").first
                    card.wait_for()
                    assert page.get_by_role("button",name="Byt WOD",exact=True).count()==0
                    assert page.get_by_role("button",name="Flytt økt",exact=True).count()==0
                    assert card.bounding_box()["height"]<160,card.bounding_box()
                    card.get_by_role("button",name="Handlingar for",exact=False).tap()
                    menu=page.get_by_role("dialog",name="Øktmeny:",exact=False)
                    menu.get_by_role("button",name="Kopla til utført PT-økt").tap()
                    evidence=page.get_by_role("dialog",name="Kopla til utført PT-økt")
                    evidence.get_by_role("button",name="Mancave Paincave",exact=False).wait_for()
                    check(page,"pt-equivalent-picker",w,h)
                    evidence.get_by_role("button",name="Lukk",exact=True).tap()
                    card.get_by_role("button",name="Handlingar for",exact=False).tap()
                    menu.get_by_role("button",name="Flytt økt",exact=True).tap()
                    menu.get_by_role("button",name="Lagra plassering").wait_for()
                    check(page,"pt-move-sheet",w,h)
                    menu.get_by_role("button",name="Tilbake",exact=True).tap()
                    menu.get_by_role("button",name="Byt WOD",exact=True).tap()
                    picker=page.get_by_role("dialog",name="WOD til økta")
                    picker.wait_for()
                    box=picker.bounding_box()
                    assert box["x"]>=-1 and box["x"]+box["width"]<=w+1
                    # A document-width check alone misses text spilling between rows.
                    rows=picker.locator(".wod-picker-option")
                    assert rows.count()>0
                    overlaps=rows.evaluate_all("""rows => rows.flatMap((row,i)=>{
                      const box=row.getBoundingClientRect(),main=row.querySelector('.wod-picker-option-main')?.getBoundingClientRect(),next=rows[i+1]?.getBoundingClientRect();
                      return (main&&(main.bottom>box.bottom+1||main.top<box.top-1)||next&&box.bottom>next.top+1)?[row.textContent.trim().slice(0,80)]:[]
                    })""")
                    assert not overlaps,overlaps
                    picker.locator("button.gg-picker-filter-toggle").tap()
                    assert picker.get_by_role("combobox",name="Filtrer på WOD-format").is_visible()
                    picker.locator("button.gg-picker-filter-toggle").tap()
                    check(page,"pt-wod-picker",w,h)
                    picker.get_by_role("button",name="Avbryt",exact=True).tap()
                    assert page.get_by_role("button",name="Byt WOD",exact=True).count()==0
                    card.get_by_role("button",name="Opna WOD").tap()
                    preview=page.get_by_role("dialog",name="WOD-kort:",exact=False)
                    preview.wait_for()
                    assert preview.get_by_role("button",name="Tren no").count()==0
                    check(page,"pt-preview",w,h)
                    preview.get_by_role("button",name="Tilbake",exact=True).tap()
                    card.get_by_role("button",name="Handlingar for",exact=False).tap()
                    menu.get_by_role("button",name="Tilpass økt",exact=True).tap()
                    editor=page.get_by_role("dialog",name="Tilpass økt for",exact=False)
                    surface=editor.locator(".gg-studio-v2")
                    expect(surface).to_be_visible(timeout=15000)
                    expect(surface.get_by_role("navigation",name="Trinn i WOD-byggaren")).to_be_visible()
                    expect(surface.get_by_text("Berre denne planøkta",exact=False)).to_have_count(1)
                    first_dose=surface.locator(".gg-compact-dose-row input[data-inline-dose]").first
                    expect(first_dose).to_be_visible()
                    original_dose=first_dose.input_value()
                    first_dose.fill("12")
                    first_dose.press("Enter")
                    expect(first_dose).to_have_value("12")
                    first_dose.fill(original_dose)
                    first_dose.press("Enter")
                    surface.locator("details.gg-level-options > summary").tap()
                    surface.get_by_role("button",name="Bruk eige tastatur",exact=True).tap()
                    surface.locator(".gg-compact-dose-row .gg-compact-cell button").first.tap()
                    dose_panel=page.get_by_role("group",name="Dosering · talpanel")
                    expect(dose_panel).to_be_visible()
                    dose_panel.get_by_role("button",name="Lukk tastatur").tap()
                    expect(dose_panel).to_have_count(0)
                    surface.get_by_role("button",name="Skriv direkte",exact=True).tap()
                    expect(first_dose).to_have_value(original_dose)
                    surface.get_by_role("button",name="Sjå WOD",exact=True).tap()
                    expect(surface.get_by_role("region",name="Gjennomgang av WOD")).to_be_visible()
                    name_field=surface.get_by_role("textbox",name="WOD-namn",exact=True)
                    expect(name_field).to_have_count(1)
                    assert name_field.is_visible() and name_field.is_editable()
                    original_name=name_field.input_value()
                    assert original_name.startswith("Stålsnakke")
                    name_field.fill(original_name+" · test")
                    expect(name_field).to_have_value(original_name+" · test")
                    expect(surface.get_by_text("Endringa gjeld berre denne planøkta. Original-WOD blir bevart.",exact=True)).to_be_visible()
                    expect(surface.get_by_role("button",name=re.compile("^Lagra for "))).to_be_enabled()
                    name_field.fill(original_name)
                    check(page,"architect-pt-edit",w,h)
                if screen=="acta":
                    panel=page.get_by_role("region",name="Treningsrapport per del")
                    rows=panel.locator("details.acta-accordion")
                    expect(rows).to_have_count(2)
                    expect(rows.nth(0).locator(":scope > summary")).to_contain_text("DEL 0")
                    amrap=rows.nth(1)
                    expect(amrap.locator(":scope > summary")).to_contain_text("DEL A")
                    expect(amrap.locator(":scope > summary")).to_contain_text("4 rundar + 3 reps")
                    expect(amrap.locator(":scope > summary").get_by_text("4 rundar + 3 reps",exact=True)).to_be_visible()
                    expect(page.locator("details.acta-aux[open]")).to_have_count(0)
                    check(page,"acta-collapsed",w,h)
                    amrap.locator(":scope > summary").tap()
                    expect(amrap).to_have_attribute("open","")
                    expect(amrap.locator(":scope > summary").get_by_text("4 rundar + 3 reps",exact=True)).to_be_visible()
                    expect(amrap.locator(".acta-compact-results")).to_contain_text("19 reps")
                    expect(amrap.locator(".acta-compact-results")).to_contain_text("8 reps")
                    expect(amrap.locator(".acta-expanded")).to_be_visible()
                    amrap.locator("details.acta-sets > summary").tap()
                    expect(amrap.locator("details.acta-sets")).to_have_attribute("open","")
                    check(page,"acta-report",w,h)
                    amrap.locator(":scope > summary").tap()
                    expect(amrap.locator(".acta-expanded")).not_to_be_visible()
                    page.evaluate("window.dispatchEvent(new Event('gg:workout-back',{cancelable:true}))")
                    page.get_by_role("button",name="Opna rapport").wait_for()
                    home=page.get_by_role("button",name="Heim",exact=True)
                    if home.is_visible():
                        home.dispatch_event("pointerdown",{"button":0,"clientX":10,"clientY":10})
                        page.wait_for_timeout(650)
                        home.dispatch_event("pointerup")
                        home.dispatch_event("click")
                        assert page.get_by_role("dialog",name="Hurtigmeny").is_visible()
                        assert page.get_by_label("Vanlege trykk").inner_text()=="0"
                        check(page,"quick-menu-longpress",w,h)
                if screen=="select":
                    field=page.get_by_role("combobox",name="Testval")
                    field.tap()
                    page.get_by_role("listbox").wait_for(timeout=10000)
                    check(page,"select-sheet",w,h)
                    page.get_by_role("listbox").get_by_role("option").nth(1).tap()
                    assert field.input_value()=="b"
                    # Reopen after the first selection; keyboard focus and repeated touch must work.
                    field.tap()
                    page.get_by_role("listbox").wait_for(timeout=10000)
                    page.get_by_role("listbox").get_by_role("option").first.tap()
                    assert field.input_value()=="a"
                if errors: failures.append(f"{screen} {w}x{h}: JS {errors[:2]}")
            except Exception as e:
                failures.append(f"{screen} {w}x{h}: {type(e).__name__}: {e}\n{traceback.format_exc()}")
            finally:
                if page: page.close()
        for screen in ["home","wod","group","pt","my-page","maintenance","help"]:
            page=None
            try:
                page,errors=open_page(context,"/video-demo.html?scenario="+("maintenance" if screen=="maintenance" else "home"))
                page.wait_for_function("Boolean(window.__ggVideo)")
                page.evaluate("(screen)=>window.__ggVideo.setScreen(screen)",screen)
                page.wait_for_timeout(350)
                check(page,"demo-"+screen,w,h)
                if screen=="home" and 375<=w<=430 and h>=800:
                    zones=page.locator(".gg-home-zones").first
                    nav=page.locator(".app-mobile-nav").first
                    assert zones.bounding_box()["y"]+zones.bounding_box()["height"]<=nav.bounding_box()["y"]+2,"Home exceeds the available mobile viewport"
                if screen=="wod":
                    tile=page.locator(".librarium-open").first
                    tile.wait_for()
                    grid=page.locator(".librarium-grid").first
                    if "librarium-list" in (grid.get_attribute("class") or ""):
                        page.get_by_role("button",name="Byt listevisning").tap()
                    columns=grid.evaluate("(el)=>getComputedStyle(el).gridTemplateColumns.split(' ').length")
                    assert columns==2,f"Unexpected column count: {columns}"
                    expect(tile).to_have_accessible_description(re.compile(r'AMRAP.*minutt.*(?:Medisinball|Romaskin)',re.I))
                    heights=grid.locator('.gg-micro-card').evaluate_all('(els)=>els.map(el=>el.getBoundingClientRect().height)')
                    assert heights and max(heights)-min(heights)<1 and 135<=heights[0]<=137,heights
                    assert grid.locator('.gg-micro-card').first.evaluate("el=>{const s=getComputedStyle(el);return parseFloat(s.borderTopWidth)>=1&&s.borderTopStyle!=='none'&&s.borderTopColor!=='rgba(0, 0, 0, 0)'}")
                    assert grid.locator('.gg-micro-card .gg-favorite-toggle').first.evaluate('(el)=>el.getBoundingClientRect().width>=44&&el.getBoundingClientRect().height>=44')
                    assert grid.locator('.gg-micro-card .librarium-more').first.evaluate('(el)=>el.getBoundingClientRect().width>=44&&el.getBoundingClientRect().height>=44')
                    title=tile.locator(".librarium-name")
                    assert title.evaluate("(el)=>el.getBoundingClientRect().height<=32.5")
                    assert page.get_by_role("combobox",name="Kategori").count()==0
                    assert page.locator(".librarium-folder-entry").count()==0
                    page.get_by_role("button",name="Vis fleire filter").tap()
                    filters=page.get_by_role("dialog",name="Filter",exact=True)
                    expect(filters).to_be_visible()
                    assert filters.evaluate("(el)=>el.open&&el.matches(':modal')")
                    expect(filters.get_by_role("group",name="Samlingar")).to_be_visible()
                    filters.get_by_text("Avansert",exact=True).tap()
                    expect(filters.get_by_role("combobox",name="Kategori")).to_be_visible()
                    check(page,"librarium-filter-dialog",w,h)
                    filters.get_by_role("button",name="Lukk filter").tap()
                    expect(filters).to_have_count(0)
                    page.locator(".librarium-more").first.tap()
                    menu=page.get_by_role("dialog",name="Handlingar for",exact=False)
                    menu.wait_for()
                    assert menu.get_by_role("button",name="Lukk",exact=True).is_visible()
                    check(page,"librarium-menu",w,h)
                    menu.get_by_role("button",name="Lukk",exact=True).tap()
                    page.get_by_role("combobox",name="Sorter WOD").select_option("name")
                    tile.tap()
                    card=page.get_by_role("dialog",name="WOD-kort:",exact=False)
                    card.wait_for()
                    check(page,"librarium-full-card",w,h)
                    card.get_by_role("button",name="Dosering",exact=True).tap()
                    check(page,"librarium-full-dose",w,h)
                    card.get_by_role("button",name="Tilbake",exact=True).tap()
                    tile.wait_for()
                    page.close()
                    page,errors=open_page(context,"/video-demo.html?scenario=audit-folders")
                    page.wait_for_function("Boolean(window.__ggVideo)")
                    page.evaluate("window.__ggVideo.setScreen('wod')")
                    page.locator(".librarium-tile").first.wait_for()
                    assert page.locator(".librarium-folder-entry").count()==0
                    page.get_by_role("button",name="Vis fleire filter").tap()
                    filters=page.get_by_role("dialog",name="Filter",exact=True)
                    filters.get_by_role("button",name="Test WODs",exact=True).tap()
                    filters.get_by_role("button",name="Vis 1 WOD-ar",exact=True).tap()
                    expect(page.locator(".librarium-name")).to_have_text(["Sünde Böse"])
                    check(page,"custom-category-filter",w,h)
                    page.get_by_role("button",name="Tilbake til WOD-bibliotek").tap()
                    page.get_by_role("button",name="Vis fleire filter").tap()
                    filters.get_by_role("button",name="Treningsplanar",exact=True).tap()
                    filters.get_by_role("button",name="Vis",exact=False).filter(has_text="planar").tap()
                    folders=page.get_by_role("region",name="Treningsplanmapper")
                    folders.wait_for()
                    assert folders.get_by_role("button",name="Ny treningsplan",exact=False).is_visible()
                    assert page.locator(".librarium-tile").count()==0
                    check(page,"plan-folders",w,h)
                    folders.get_by_role("button",name="Introkurs",exact=False).tap()
                    page.locator(".librarium-tile").first.wait_for()
                    assert page.locator(".librarium-name").all_text_contents()==["Z – Første økt","A – Andre økt"]
                    check(page,"plan-folder-open",w,h)
                    page.get_by_role("button",name="Tilbake til treningsplanar").tap()
                    folders.get_by_role("button",name="Ny treningsplan",exact=False).tap()
                    assert page.locator(".librarium-tile").count()==0
                    page.get_by_role("button",name="Nylege",exact=True).tap()
                    page.locator(".librarium-tile").first.wait_for()
                    assert page.locator(".librarium-name").all_text_contents()==["Stålsnakke · 12 min","Z – Første økt"]
                    check(page,"recent-personal-wods",w,h)
                if errors: failures.append(f"demo {screen} {w}x{h}: JS {errors[:2]}")
            except Exception as e: failures.append(f"demo {screen} {w}x{h}: {e}")
            finally:
                if page: page.close()
        context.close()
    browser.close()
(OUT/"report.json").write_text(json.dumps({"checks":report,"failures":failures},ensure_ascii=False,indent=2))
print("RESPONSIVE AUDIT:",len(report),"snapshots;",len(failures),"failures",flush=True)
for failure in failures: print("FAIL:",failure,flush=True)
if failures: sys.exit(1)
