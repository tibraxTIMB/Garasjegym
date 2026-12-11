"""Test the real built /admin/ entry with synthetic auth and REST responses only."""
import base64,json,time,zipfile
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4184/Garasjegym/"
PROJECT="https://werkstatt-audit.supabase.test"
ACTOR="00000000-0000-4000-8000-000000000001"
def b64(v): return base64.urlsafe_b64encode(json.dumps(v,separators=(",",":")).encode()).decode().rstrip("=")
def run(browser,role,approved,server_admin,allowed,width=1440,height=900,locked=False):
    context=browser.new_context(viewport={"width":width,"height":height},service_workers="block")
    errors=[]; requests=[]; authenticated=False
    transferred=None; transfer_writes=0
    saved_plan=None; plan_writes=0
    transfer_id="00000000-0000-4000-8000-000000000099"
    transfer_wod={"name":"Bruprøve","format":"EMOM","category":"main","duration_minutes":8,"movements":"5 Deadlift","notes":"","is_published":False,"timer_settings":{"duration_seconds":480,"work_seconds":120,"rounds":4,"workout_schema":{"version":6,"format":"EMOM","duration_seconds":480,"interval":{"work_every_seconds":120},"items":[{"sort_order":1,"exercise_name":"Deadlift","reps":5,"load_kg":50}],"wod_engine":{"version":1,"participation":"individual","collaboration":"solo","blocks":[{"format":"EMOM","duration_seconds":480}]}}}}
    if allowed:
        seeded={"version":1,"title":"Bruprøveprosjekt","entries":[{"id":transfer_id,"reviewed":True,"validated":True,"wod":transfer_wod}]}
        context.add_init_script("if(window===window.top){localStorage.setItem("+json.dumps("gg.werkstatt.wod-project.v1."+ACTOR)+","+json.dumps(json.dumps(seeded))+")}")
        context.add_init_script("if(window===window.top){localStorage.setItem("+json.dumps("gg.werkstatt.plan-project.v1."+ACTOR)+","+json.dumps(json.dumps({"version":1,"title":"Freigabeprøve","rows":[]}))+")}")
    user={"id":ACTOR,"aud":"authenticated","role":"authenticated","email":"admin@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    token=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":ACTOR,"aud":"authenticated","role":"authenticated","exp":int(time.time())+3600,"iat":int(time.time())})+".fixture"
    profile={"id":ACTOR,"display_name":"Testadministrator","role":role,"active":approved,"membership_status":"approved" if approved else "pending"}
    session={"access_token":token,"refresh_token":"synthetic-refresh","token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"user":user}
    def route(r):
        nonlocal authenticated,transferred,transfer_writes,saved_plan,plan_writes
        u=urlparse(r.request.url)
        if u.netloc=="127.0.0.1:4184": return r.continue_()
        if r.request.url.startswith(PROJECT+"/"):
            p=u.path;method=r.request.method
            headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-expose-headers":"content-range","access-control-allow-methods":"GET,HEAD,POST,OPTIONS"}
            def reply(body,status=200,extra=None):r.fulfill(status=status,content_type="application/json",body=json.dumps(body),headers={**headers,**(extra or {})})
            if method=="OPTIONS":return reply({})
            requests.append((method,p))
            if p=="/auth/v1/token" and method=="POST":
                authenticated=True
                return reply(session)
            if p=="/auth/v1/user":return reply(user if authenticated else {"message":"not signed in"},200 if authenticated else 401)
            if p=="/auth/v1/logout":
                authenticated=False
                return reply({})
            if p=="/rest/v1/rpc/is_admin":return reply(server_admin)
            if p=="/rest/v1/rpc/get_coffee_stats":return reply({"bought":1,"made":0,"sold":0,"revenue":0,"popular":[{"name":"Testkaffi","quantity":1}]})
            if p=="/rest/v1/garage_maintenance_schedule":return reply({"started_at":"2026-11-01T00:00:00Z"})
            if p=="/rest/v1/coffee_settings":return reply({"is_open":True,"closed_message":""})
            if p=="/rest/v1/profiles" and "application/vnd.pgrst.object+json" in r.request.headers.get("accept",""):return reply(profile)
            if method=="HEAD":return r.fulfill(status=200,headers={**headers,"content-range":"*/4"},body="")
            if method=="POST" and p=="/rest/v1/wods" and allowed:
                payload=r.request.post_data_json
                expected={**transfer_wod,"id":transfer_id,"name":"Bruprøve i app","is_published":True,"is_archived":False,"created_by":ACTOR}
                assert payload==expected,(payload,expected)
                assert transferred is None
                transferred=payload;transfer_writes+=1
                return reply(transferred,201)
            if method=="POST" and p=="/rest/v1/pt_program_templates" and allowed:
                payload=r.request.post_data_json
                assert saved_plan is None and payload["title"]=="Freigabeprøve"
                assert payload["created_by"]==ACTOR and payload["weeks"]==2 and payload["sessions_per_week"]==1
                assert len(payload["sessions"])==1 and payload["sessions"][0]["wod_id"]=="audit-wod"
                assert payload["sessions"][0]["workout_snapshot"]["timer_settings"]["workout_schema"]["items"][0]["reps"]==10
                assert "client_id" not in payload
                saved_plan=payload;plan_writes+=1
                return reply(saved_plan,201)
            if method=="GET" and p.startswith("/rest/v1/"):
                fixture={"id":"audit-wod","name":"Programmeringsprøve","format":"AMRAP","category":"main","duration_minutes":4,"movements":"10 Air squat","notes":"","is_published":True,"is_archived":False,"timer_settings":{"workout_schema":{"version":6,"format":"AMRAP","duration_seconds":240,"items":[{"exercise_id":"audit-squat","exercise_name":"Air squat","sort_order":1,"reps":10}]}}}
                member={"id":"00000000-0000-4000-8000-000000000002","display_name":"Testkunde","role":"member","active":True,"membership_status":"approved"}
                query=parse_qs(u.query)
                if p=="/rest/v1/profiles":
                    rows=[member] if query.get("role")==["eq.member"] else [profile]
                elif p=="/rest/v1/coffee_products":rows=[{"id":"audit-coffee","name":"Testkaffi","category":"Kaffi","description":"Testprodukt","price":0,"is_active":True,"prep_minutes":3,"option_groups":[]}]
                elif p=="/rest/v1/coffee_orders":rows=[{"id":"audit-order","status":"new","member_id":member["id"],"total":0,"created_at":"2026-12-07T08:00:00Z","profiles":{"display_name":"Testkunde"},"coffee_order_items":[{"id":"audit-line","product_name":"Testkaffi","quantity":1,"unit_price":0,"options":[]}]}]
                elif p=="/rest/v1/garage_maintenance_log":rows=[]
                elif p=="/rest/v1/garage_equipment_inventory":rows=[{"equipment_key":"audit-item","equipment_label":"Teststong","available":2,"inventory_kind":"item","group_key":"anna","weight_kg":20,"notes":"","updated_at":"2026-12-01T00:00:00Z"}]
                elif p=="/rest/v1/exercises":rows=[{"id":"audit-squat","name":"Air squat","category":"Styrke","equipment":"Ingen","body_area":"Bein","is_active":True}]
                elif p=="/rest/v1/wods":
                    rows=([transferred] if transferred else []) if query.get("id")==["eq."+transfer_id] else [fixture]+([transferred] if transferred else [])
                elif p=="/rest/v1/pt_program_templates":rows=[saved_plan] if saved_plan else []
                elif p=="/rest/v1/pt_client_assignments":rows=[{"id":"audit-assignment","member_id":member["id"],"status":"active"}]
                elif p=="/rest/v1/pt_service_requests":rows=[{"id":"audit-request","member_id":member["id"],"service_title":"PT-prøve","status":"pending","created_at":"2026-11-29T10:00:00Z"}]
                elif p=="/rest/v1/pt_programs" and query.get("client_id")==["eq."+ACTOR]:rows=[{"id":"audit-program","client_id":ACTOR,"title":"Samanlikningsprøve","status":"active","archived_at":None}]
                elif p=="/rest/v1/pt_program_sessions" and "audit-program" in str(query.get("program_id",[])):rows=[{"id":"audit-session","program_id":"audit-program","title":"Samanlikningsøkt","scheduled_date":"2026-11-30","estimated_minutes":20,"status":"completed","session_kind":"training","workout_log_id":"audit-log","archived_at":None}]
                elif p=="/rest/v1/workout_logs" and "score_rounds" in str(query.get("select",[])):
                    assert query.get("member_id")==["eq."+ACTOR],query
                    rows=[{"id":"export-log","member_id":ACTOR,"title":"Excel-prøve","workout_date":"2026-12-07","format":"Strength","result_data":{"completed":True}}]
                elif p=="/rest/v1/workout_exercises":rows=[{"id":"export-ex","workout_log_id":"export-log","exercise_name":"Deadlift","sort_order":1}]
                elif p=="/rest/v1/workout_sets":rows=[{"id":"export-set","workout_exercise_id":"export-ex","set_number":1,"reps":6,"load_kg":55}]
                elif p=="/rest/v1/workout_logs" and "audit-log" in str(query.get("id",[])):rows=[{"id":"audit-log","member_id":ACTOR,"result_data":{"elapsed_seconds":900}}]
                else:rows=[]
                return reply(rows,extra={"content-range":"*/"+str(len(rows))})
            return reply({"message":"Synthetic audit denies all mutations"},403)
        return r.abort()
    context.route("**/*",route)
    if locked:context.add_init_script(f"localStorage.setItem('garasjegym.workout-draft.v1.{ACTOR}', JSON.stringify({{version:1,memberId:'{ACTOR}',mode:'active'}}))")
    page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    try:
        page.goto(BASE+"admin/",wait_until="domcontentloaded")
        if width<1100:
            expect(page.get_by_role("heading",name="Bruk PC",exact=True)).to_be_visible()
            expect(page.get_by_role("button",name="Logg inn",exact=True)).to_have_count(0)
            assert not requests,requests
            print("PASS narrow display blocked",width,height,flush=True)
            return
        expect(page.get_by_role("button",name="Logg inn",exact=True)).to_be_visible(timeout=20000)
        page.get_by_label("E-post",exact=True).fill("admin@example.test")
        page.get_by_label("Passord",exact=True).fill("synthetic-only-password")
        page.get_by_role("button",name="Logg inn",exact=True).click()
        if allowed:
            nav=page.get_by_role("navigation",name="Administrasjonsmeny")
            expect(nav).to_be_visible(timeout=20000)
            expect(page.get_by_role("heading",name="Kontrollrom",exact=True)).to_be_visible()
            expect(page.locator(".wk-metric").first.locator("strong")).to_have_text("4")
            assert nav.locator("button").count()==12
            nav.get_by_role("button",name="Medlemmer",exact=True).click()
            expect(page.get_by_role("heading",name="Medlemmer",exact=True)).to_be_visible()
            expect(page.get_by_role("button",name="Detaljar",exact=True)).to_be_visible(timeout=15000)
            page.get_by_role("button",name="Detaljar",exact=True).click()
            expect(page.get_by_role("button",name="Administrer tilgang",exact=False)).to_be_visible()
            page.get_by_role("button",name="Treningshistorikk og Excel",exact=False).click()
            export=page.get_by_role("region",name="Excel-eksport av treningshistorikk",exact=True)
            expect(export.get_by_role("combobox",name="Brukar for Excel-eksport")).to_have_value(ACTOR,timeout=15000)
            export.get_by_role("button",name="Hent utval",exact=True).click()
            expect(export.get_by_role("table").get_by_text("Excel-prøve",exact=True)).to_be_visible(timeout=15000)
            export.get_by_role("button",name="Øvingar og belastning",exact=True).click()
            expect(export.get_by_role("table").get_by_text("Deadlift",exact=True)).to_be_visible()
            expect(export.get_by_role("table").get_by_text("330",exact=True)).to_be_visible()
            download=export.get_by_role("button",name="Last ned Excel (.xlsx)",exact=True)
            expect(download).to_be_disabled()
            export.get_by_role("checkbox",name="Eg har kontrollert utvalet",exact=False).check()
            with page.expect_download() as dl:
                download.click()
            with zipfile.ZipFile(dl.value.path()) as workbook:
                assert workbook.testzip() is None
                assert "Excel-prøve" in workbook.read("xl/worksheets/sheet1.xml").decode()
                detail=workbook.read("xl/worksheets/sheet2.xml").decode()
                assert "Deadlift" in detail and "55 kg" in detail and "<v>330</v>" in detail
            nav.get_by_role("button",name="Medlemmer",exact=True).click()
            page.get_by_role("textbox",name="Søk i medlemsregister").fill("ikkje-eit-treff")
            expect(page.get_by_text("Ingen treff.",exact=True)).to_be_visible()
            nav.get_by_role("button",name="Kontrollrom",exact=True).click()
            expect(page.get_by_role("heading",name="Kontrollrom",exact=True)).to_be_visible()
            page.keyboard.press("Control+k")
            expect(page.get_by_role("textbox",name="Søk i administrasjonsmenyen")).to_be_focused()
            page.get_by_role("textbox",name="Søk i administrasjonsmenyen").fill("rapport")
            page.locator(".wk-search-results").get_by_role("button",name="Rapportar",exact=False).click()
            expect(page.get_by_role("heading",name="Rapportar",exact=True)).to_be_visible()
            expect(page.get_by_role("heading",name="Aktivitet per medlem")).to_be_visible(timeout=15000)
            page.get_by_role("combobox",name="Medlem for plansamanlikning",exact=True).select_option(ACTOR)
            expect(page.get_by_text("Samanlikningsøkt",exact=True)).to_be_visible(timeout=15000)
            expect(page.get_by_role("row").filter(has_text="Samanlikningsøkt")).to_contain_text("15:00")
            expect(page.get_by_role("row").filter(has_text="Samanlikningsøkt")).to_contain_text("-5.0")
            nav.get_by_role("button",name="Kontrollrom",exact=True).click()
            expect(page.get_by_role("heading",name="Kontrollrom",exact=True)).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
            nav.get_by_role("button",name="PT Studio",exact=True).click()
            expect(page.get_by_role("heading",name="PT-arbeidsbord",exact=True)).to_be_visible(timeout=15000)
            expect(page.get_by_role("heading",name="Oppfølgingskø · 1",exact=True)).to_be_visible(timeout=15000)
            page.get_by_role("button",name="Vel PT-førespurnad: PT-prøve for Testkunde",exact=True).click()
            expect(page.get_by_role("button",name="Handsama i PT Studio",exact=False)).to_be_visible()
            page.get_by_role("combobox",name="Oppfølgingstype",exact=True).select_option("checkin")
            expect(page.get_by_role("heading",name="Oppfølgingskø · 0",exact=True)).to_be_visible()
            page.get_by_role("button",name="Vel kunde Testkunde",exact=True).click()
            expect(page.get_by_role("button",name="Treningsplan",exact=True)).to_be_visible()
            expect(page.get_by_role("heading",name="Progresjonsverkstad",exact=True)).to_be_visible()
            page.get_by_role("combobox",name="Progresjonskonsept",exact=True).select_option("clean")
            expect(page.get_by_text("Startposisjon og hoftehengsel",exact=True).first).to_be_visible()
            nav.get_by_role("button",name="WOD Studio",exact=True).click()
            expect(page.get_by_role("heading",name="Prosjektbasert WOD-produksjon",exact=True)).to_be_visible(timeout=15000)
            page.get_by_role("button",name="Arbeidskopi",exact=True).click()
            page.get_by_role("button",name="Vel arbeidskopi Programmeringsprøve",exact=True).click()
            expect(page.get_by_role("button",name="Test i Tablet Lab",exact=False)).to_be_visible()
            page.get_by_role("button",name="Marker manuelt gjennomgått",exact=False).click()
            expect(page.get_by_role("row").filter(has_text="Programmeringsprøve")).to_contain_text("Gjennomgått")
            expect(page.get_by_text("2 av 2 planlagde øvingsførekomstar klassifiserte.",exact=False)).to_be_visible()
            if width==1280:
                nav.get_by_role("button",name="Publisering",exact=True).click()
                page.get_by_role("button",name="Vel publisering Bruprøve",exact=True).click()
                page.get_by_role("textbox",name="Publiseringsnamn WOD",exact=True).fill("Bruprøve i app")
                page.get_by_role("button",name="Kontroller WOD-overføring",exact=True).click()
                assert transfer_writes==0
                page.get_by_role("button",name="Godkjenn og overfør WOD",exact=True).click()
                expect(page.get_by_text("WOD lagra og kontrollert i appbiblioteket.",exact=True)).to_be_visible(timeout=15000)
                page.get_by_role("button",name="Opna kontroll i WOD Studio",exact=False).click()
            else:
                page.get_by_role("button",name="Vel arbeidskopi Bruprøve",exact=True).click()
                page.get_by_role("textbox",name="Namn i appen",exact=True).fill("Bruprøve i app")
                page.get_by_role("button",name="Kontroller overføring",exact=True).click()
                expect(page.get_by_text("Ny publisert WOD: Bruprøve i app",exact=True)).to_be_visible()
                assert transfer_writes==0
                page.get_by_role("button",name="Godkjenn og overfør til app",exact=True).click()
                expect(page.get_by_text("Overført og kontrollert i det felles WOD-biblioteket.",exact=True)).to_be_visible(timeout=15000)
            expect(page.get_by_role("row").filter(has_text="Bruprøve")).to_contain_text("Overført til app")
            assert transfer_writes==1 and transferred["timer_settings"]==transfer_wod["timer_settings"]
            page.get_by_role("button",name="Kontroller gjeldande appversjon",exact=True).click()
            expect(page.get_by_text("Gjeldande bibliotekinnhald samsvarar",exact=True)).to_be_visible(timeout=15000)
            page.get_by_role("button",name="Test gjeldande appversjon i Tablet Lab",exact=True).click()
            published_pip=page.get_by_role("region",name="Nettbrettlaboratorium")
            published_frame=page.frame_locator('iframe[title="GarasjeGym – ekte nettbrettapp med testdata"]')
            expect(published_frame.locator("html")).to_have_attribute("data-gg-lab-content","wod",timeout=20000)
            expect(published_frame.get_by_role("dialog").get_by_text("Bruprøve i app",exact=True)).to_be_visible(timeout=20000)
            published_frame.get_by_role("button",name="Tren no",exact=True).click(timeout=15000)
            # Normal launch now opens the ready timer directly. Verify optional
            # preparation still shows the exact transferred exercise and returns to the timer.
            expect(published_frame.locator(".gg-live-timer")).to_be_visible(timeout=20000)
            expect(published_frame.get_by_role("button",name="Opne treningstimer",exact=True)).to_have_count(0)
            prepare=published_frame.locator(".gg-live-timer").get_by_role("button",name="Tilpass økta før start",exact=True)
            expect(prepare).to_be_visible()
            expect(published_frame.get_by_role("button",name="Tilpass økta før start",exact=True)).to_have_count(1)
            prepare.click()
            review=published_frame.get_by_role("region",name="Gjennomgang før start",exact=True)
            expect(review).to_be_visible(timeout=20000)
            expect(review.get_by_text("Deadlift",exact=True)).to_be_visible()
            review.get_by_role("button",name="Opne treningstimer",exact=True).click()
            expect(published_frame.locator(".gg-live-timer")).to_be_visible(timeout=20000)
            expect(prepare).to_be_visible()
            published_frame.locator(".gg-live-timer").get_by_role("button",name="Start no",exact=True).click()
            expect(prepare).to_have_count(0)
            published_pip.get_by_role("button",name="Lukk nettbrett",exact=True).click()
            expect(published_pip).to_have_count(0)
            nav.get_by_role("button",name="Plan Studio",exact=True).click()
            expect(page.get_by_role("region",name="Planproduksjon")).to_be_visible()
            page.get_by_role("button",name="Programmeringsbord",exact=True).click()
            board=page.get_by_role("region",name="Programmeringsbord")
            expect(board).to_be_visible(timeout=20000)
            expect(board.get_by_role("button",name="Vel veke 2 Måndag",exact=True)).to_be_visible()
            board.get_by_role("button",name="Vel veke 2 Måndag",exact=True).click()
            expect(board.locator(".wk-board-list button").filter(has_text="Bruprøve i app")).to_be_visible(timeout=15000)
            board.locator(".wk-board-list button").filter(has_text="Programmeringsprøve").click()
            card=board.locator(".wk-board-card").filter(has_text="Programmeringsprøve")
            expect(card).to_be_visible()
            card.click(button="right")
            expect(board.get_by_role("group",name="Snøgghandlingar for økt",exact=True)).to_be_visible()
            board.get_by_role("button",name="Lukk handlingar",exact=True).click()
            card.click()
            board.get_by_role("button",name="Førehandsvis i Tablet Lab",exact=True).click()
            pip=page.get_by_role("region",name="Nettbrettlaboratorium")
            expect(pip).to_be_visible()
            expect(pip.locator(".wk-lab-source")).to_contain_text("Programmeringsprøve")
            frame=page.frame_locator('iframe[title="GarasjeGym – ekte nettbrettapp med testdata"]')
            expect(frame.locator("html")).to_have_attribute("data-gg-lab-content","wod",timeout=20000)
            expect(frame.get_by_text("TESTLAB · ingen resultat blir lagra i produksjon")).to_be_visible()
            pip.get_by_role("button",name="Byt nettbrettretning",exact=True).click()
            expect(pip.get_by_text("1280 × 800",exact=False)).to_be_visible()
            pip.get_by_role("button",name="Minimer nettbrett",exact=True).click()
            expect(pip.get_by_role("button",name="Vis nettbrett",exact=True)).to_be_visible()
            board.get_by_role("button",name="Fleirval",exact=True).click()
            board.get_by_role("button",name="Vel alle viste økter",exact=True).click()
            board.get_by_label("Handling",exact=True).select_option("copy")
            board.get_by_role("button",name="Kontroller massehandling",exact=True).click()
            expect(board.get_by_text("Kontroller før utføring",exact=True)).to_be_visible()
            expect(card).to_have_count(1)
            board.get_by_role("button",name="Utfør på kladd",exact=True).click()
            expect(card).to_have_count(2)
            page.get_by_role("button",name="Angre",exact=True).click()
            expect(card).to_have_count(1)
            board.get_by_role("button",name="Kontroller før lagring",exact=True).click()
            page.get_by_text("Eg har kontrollert alle øktene og ønskjer å oppretta ein ny, sjølvstendig planmal.",exact=True).click()
            page.get_by_role("button",name="Legg i publiseringskø",exact=True).click()
            expect(page.get_by_role("heading",name="Publiseringsbord",exact=True)).to_be_visible(timeout=15000)
            assert plan_writes==0
            page.get_by_role("button",name="Vel publisering Freigabeprøve",exact=True).click()
            page.get_by_role("button",name="Kontroller planoverføring",exact=True).click()
            assert plan_writes==0
            page.get_by_role("button",name="Godkjenn og overfør plan",exact=True).click()
            expect(page.get_by_text("Planmal lagra og kontrollert. Ingen kundetildeling utført.",exact=True)).to_be_visible(timeout=15000)
            assert plan_writes==1
            expect(page.get_by_role("button",name="Vel kunde og tildel",exact=False)).to_be_visible()
            nav.get_by_role("button",name="Kontrollrom",exact=True).click()
            expect(pip).to_be_visible()
            pip.get_by_role("button",name="Vis nettbrett",exact=True).click()
            pip.get_by_role("button",name="Lukk nettbrett",exact=True).click()
            expect(pip).to_have_count(0)
            nav.get_by_role("button",name="Drift og utstyr",exact=True).click()
            inventory=page.get_by_role("table",name="Utstyrsregister på PC",exact=True)
            expect(inventory).to_be_visible(timeout=15000)
            expect(inventory.get_by_role("row").filter(has_text="Teststong")).to_contain_text("20")
            page.get_by_role("combobox",name="Filtrer utstyrstype",exact=True).select_option("anna")
            expect(inventory.get_by_role("row").filter(has_text="Teststong")).to_be_visible()
            # Check readable contrast on real computed table headers / cells and focus outlines.
            contrast=page.evaluate("""() => {
                const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number);
                const lum=c=>c.map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);
                const ratio=el=>{const fg=lum(rgb(getComputedStyle(el).color));let bg=el;while(bg&&['rgba(0, 0, 0, 0)','transparent'].includes(getComputedStyle(bg).backgroundColor))bg=bg.parentElement;const l=lum(rgb(getComputedStyle(bg||document.body).backgroundColor));return (Math.max(fg,l)+.05)/(Math.min(fg,l)+.05)};
                return [...document.querySelectorAll('.wk-inventory-office th,.wk-inventory-office td,.wk-inventory-office select,.wk-inventory-office .wk-secondary')].filter(el=>el.getClientRects().length).map(el=>[el.textContent.slice(0,60),ratio(el)])
            }""")
            assert contrast and all(r>=4.5 for _,r in contrast),contrast
            print("PC inventory contrast minimum",min(r for _,r in contrast),flush=True)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
            page.get_by_role("button",name="Vedlikehald",exact=True).click()
            maintenance=page.get_by_role("table",name="Vedlikehaldsplan på PC",exact=True)
            expect(maintenance).to_be_visible(timeout=15000)
            expect(maintenance.get_by_role("row").filter(has_text="Vekesjekk")).to_contain_text("7 dagar")
            maintenance.get_by_role("row").filter(has_text="Vekesjekk").get_by_role("button",name="Sjekkliste").click()
            expect(page.get_by_role("button",name="Kvitter og lagre",exact=True)).to_be_disabled()
            page.get_by_role("checkbox",name="Tørk av benk, matter, handtak og utstyr med synleg sveitte.").check()
            expect(page.get_by_role("button",name="Kvitter og lagre",exact=True)).to_be_disabled()
            nav.get_by_role("button",name="Kaffebar",exact=True).click()
            queue=page.get_by_role("table",name="Ordrekø på PC",exact=True)
            expect(queue).to_be_visible(timeout=15000)
            queue.get_by_role("button",name="Testkunde",exact=False).click()
            expect(page.get_by_role("table",name="Ordrelinjer",exact=True)).to_contain_text("Testkaffi")
            expect(page.get_by_role("button",name="Stadfest",exact=True)).to_be_visible()
            page.get_by_role("button",name="Meny",exact=True).click()
            products=page.get_by_role("table",name="Produktregister på PC",exact=True)
            expect(products).to_be_visible()
            products.get_by_role("button",name="Rediger",exact=True).click()
            expect(page.get_by_role("textbox",name="Produktnamn",exact=True)).to_have_value("Testkaffi")
            expect(page.locator(".coffee-product-grid")).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
            nav.get_by_role("button",name="WOD Studio",exact=True).click()
            page.get_by_role("button",name="Fullt WOD-bibliotek",exact=True).click()
            register=page.get_by_role("table",name="WOD-register på PC",exact=True)
            expect(register).to_be_visible(timeout=20000)
            expect(page.get_by_role("button",name="Lite WOD-søkjetastatur")).to_have_count(0)
            page.get_by_role("textbox",name="Søk WOD",exact=True).fill("Programmeringsprøve")
            register.get_by_role("button",name="Programmeringsprøve",exact=True).click()
            expect(page.get_by_role("region",name="WOD-eigenskapar",exact=True).or_(page.get_by_role("complementary",name="WOD-eigenskapar",exact=True))).to_be_visible()
            expect(page.get_by_role("table",name="Dosering AMRAP",exact=True)).to_be_visible()
            page.get_by_role("button",name="Opprett WOD",exact=True).click()
            desk=page.get_by_role("region",name="WOD-programmering på PC",exact=True)
            expect(desk).to_be_visible(timeout=20000)
            desk.get_by_role("textbox",name="WOD-namn",exact=True).fill("PC tabellprøve")
            desk.get_by_role("combobox",name="WOD-format",exact=True).select_option("EMOM")
            interval=desk.get_by_role("group",name="EMOM · hurtigval på PC",exact=True)
            interval.get_by_role("button",name="3 min",exact=True).click()
            counts=desk.get_by_role("group",name="Tal intervall · hurtigval på PC",exact=True)
            counts.get_by_role("button",name="3",exact=True).click()
            expect(desk.get_by_role("spinbutton",name="Total tid (min)",exact=True)).to_have_value("9")
            expect(counts.get_by_role("button",name="3",exact=True)).to_have_attribute("aria-pressed","true")
            desk.get_by_role("spinbutton",name="Ekstra sekund",exact=True).fill("15")
            counts.get_by_role("button",name="3",exact=True).click()
            expect(desk.get_by_role("spinbutton",name="Total tid (ekstra sekund)",exact=True)).to_have_value("45")
            desk.get_by_role("combobox",name="WOD-format",exact=True).select_option("AMRAP")
            desk.get_by_role("textbox",name="Søk øvingar på PC",exact=True).fill("Air squat")
            desk.get_by_role("button",name="Legg til Air squat i vald del",exact=True).click(timeout=20000)
            reps=desk.get_by_role("textbox",name="Air squat RX Reps",exact=True)
            expect(reps).to_be_visible()
            reps.fill("15");reps.press("Tab");expect(reps).to_have_value("15")
            desk.get_by_role("button",name="Scaled",exact=True).click()
            expect(desk.get_by_role("textbox",name="Air squat Scaled Reps",exact=True)).to_have_value("15")
            desk.get_by_role("button",name="RX",exact=True).click()
            desk.get_by_role("combobox",name="Format for ny øktdel",exact=True).select_option("For Time")
            desk.get_by_role("button",name="Del",exact=True).click()
            expect(desk.locator(".wk-wod-part-table")).to_have_count(2)
            expect(desk.get_by_role("textbox",name="Air squat RX Reps",exact=True)).to_have_value("15")
            desk.get_by_role("button",name="Legg til Air squat i vald del",exact=True).click()
            expect(desk.get_by_role("textbox",name="Air squat RX Reps",exact=True)).to_have_count(2)
            first=desk.get_by_role("textbox",name="Air squat RX Reps",exact=True).first
            first.fill("abc");first.press("Enter")
            expect(first).to_have_attribute("aria-invalid","true")
            expect(first).to_be_focused()
            first.press("Escape")
            expect(first).to_have_value("15")
            expect(first).to_have_attribute("aria-invalid","false")
            first.fill("16");first.press("Enter")
            expect(first).to_have_value("16")
            next_field=desk.locator("input[data-dose-cell]").nth(1)
            expect(next_field).to_be_focused()
            first.fill("15");first.press("Tab")
            expect(first).to_have_value("15")
            desk.get_by_role("combobox",name="Format for ny øktdel",exact=True).select_option("EMOM")
            desk.get_by_role("button",name="Del",exact=True).click()
            expect(desk.locator(".wk-wod-part-table")).to_have_count(3)
            presets=desk.get_by_role("group",name="EMOM · hurtigval på PC",exact=True)
            expect(presets).to_be_visible()
            presets.get_by_role("button",name="3 min",exact=True).click()
            expect(presets.get_by_role("button",name="3 min",exact=True)).to_have_attribute("aria-pressed","true")
            expect(desk.get_by_role("spinbutton",name="Intervall (min)",exact=True)).to_have_value("3")
            expect(desk.get_by_role("spinbutton",name="Ekstra sekund",exact=True)).to_have_value("0")
            desk.get_by_role("spinbutton",name="Ekstra sekund",exact=True).fill("15")
            expect(desk.get_by_role("spinbutton",name="Ekstra sekund",exact=True)).to_have_value("15")
            expect(presets.get_by_role("button",name="3 min",exact=True)).to_have_attribute("aria-pressed","false")
            presets.get_by_role("button",name="2 min",exact=True).click()
            expect(desk.get_by_role("spinbutton",name="Intervall (min)",exact=True)).to_have_value("2")
            expect(desk.get_by_role("spinbutton",name="Ekstra sekund",exact=True)).to_have_value("0")
            expect(page.locator(".gg-sixstep-mobile")).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
            page.once("dialog",lambda d:d.dismiss())
            nav.get_by_role("button",name="Kontrollrom",exact=True).click()
            expect(desk.get_by_role("textbox",name="WOD-namn",exact=True)).to_have_value("PC tabellprøve")
            page.once("dialog",lambda d:d.accept())
            nav.get_by_role("button",name="Kontrollrom",exact=True).click()
            expect(page.get_by_role("heading",name="Kontrollrom",exact=True)).to_be_visible()
            nav.get_by_role("button",name="WOD Studio",exact=True).click()
            expect(page.get_by_role("heading",name="Prosjektbasert WOD-produksjon",exact=True)).to_be_visible()
            page.once("dialog",lambda d:d.accept())
            page.get_by_role("button",name="Logg ut",exact=True).click()
            expect(page.get_by_role("button",name="Logg inn",exact=True)).to_be_visible(timeout=15000)
        else:
            expect(page.get_by_role("heading",name="Aktiv økt" if locked else "Ingen tilgang",exact=True)).to_be_visible(timeout=20000)
            expect(page.get_by_role("navigation",name="Administrasjonsmeny")).to_have_count(0)
            assert not any(p.startswith("/rest/v1/") and p not in ("/rest/v1/profiles","/rest/v1/rpc/is_admin") for m,p in requests),requests
        assert not errors,errors
        assert not any(m in ("PATCH","DELETE","PUT") or m=="POST" and p not in ("/auth/v1/token","/auth/v1/logout","/rest/v1/rpc/is_admin","/rest/v1/rpc/get_coffee_stats","/rest/v1/wods","/rest/v1/pt_program_templates") for m,p in requests),requests
        assert transfer_writes==(1 if allowed else 0)
        assert plan_writes==(1 if allowed else 0)
        print("PASS",role,approved,server_admin,"locked",locked,width,height,flush=True)
    finally:context.close()

with sync_playwright() as p:
    browser=p.chromium.launch()
    try:
        run(browser,"admin",True,True,True)
        run(browser,"admin",True,True,True,1280,800)
        run(browser,"admin",True,True,False,390,844)
        run(browser,"admin",True,True,False,1024,768)
        run(browser,"manager",True,True,False)
        run(browser,"member",True,False,False)
        run(browser,"admin",False,False,False)
        run(browser,"admin",True,False,False)
        run(browser,"admin",True,True,False,locked=True)
    finally:browser.close()
