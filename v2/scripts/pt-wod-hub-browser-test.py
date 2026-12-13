"""Built PT client's WOD hub. All records are synthetic; every non-fixture request is blocked."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("FORM_PORT", "4202")
SYNTH = "formwerk-audit.supabase.test"
ACTOR, CLIENT, OTHER, PLAN, TRAINING, ACTIVE, DONE, LOG = [
    f"00000000-0000-4000-8000-{i:012}" for i in range(501, 509)
]
NOW = dt.datetime(2026, 12, 10, 9, tzinfo=dt.timezone.utc)

def payload(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


def test(browser, viewport, empty, check_feedback=False, outcome='incomplete', chronology=False):
    width, height = viewport
    context=browser.new_context(viewport=dict(width=width,height=height),has_touch=True,locale="nn-NO",timezone_id="Europe/Oslo",service_workers="block")
    user=dict(id=ACTOR,aud="authenticated",role="authenticated",email="fixture@example.test",created_at="2026-01-01T00:00:00Z",app_metadata={"provider":"email"},user_metadata={},identities=[])
    exp=int(max(time.time(), NOW.timestamp()))+3600
    auth=dict(access_token=payload({"alg":"HS256","typ":"JWT"})+"."+payload({"sub":ACTOR,"exp":exp})+".fixture",refresh_token="fixture",token_type="bearer",expires_at=exp,expires_in=3600,user=user)
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    customer=dict(id=CLIENT,display_name="Syntetisk kunde",active=True,membership_status="approved",role="member")
    actor={**customer,"id":ACTOR,"display_name":"Syntetisk PT","role":"admin"}
    plan=dict(id=PLAN,client_id=CLIENT,title="Syntetisk treningsplan",status="active",start_date="2026-12-07",weeks=3,flow_unlock_mode="open",archived_at=None)
    wod=lambda key,name:dict(id=key,name=name,format="AMRAP",duration_minutes=8,is_archived=False,is_published=True,timer_settings={})
    active_wod=wod("active-wod","Neste aktive økt")
    done_wod=wod("done-wod","Tidlegare registrert økt")
    plan_wod=wod("plan-wod","Eigen planøkt")
    foreign_wod=wod("foreign-wod","Framand treningshistorikk")
    def assignment(id,name,status,owner=CLIENT,log=None):
        return dict(id=id,member_id=owner,wod_id=name["id"],wods=name,status=status,workout_log_id=log,created_at=NOW.isoformat(),completed_at=NOW.isoformat() if log else None)
    assignments=[assignment(ACTIVE,active_wod,"assigned"),assignment(DONE,done_wod,"completed",log=LOG),assignment(OTHER,foreign_wod,"completed",owner=OTHER,log=OTHER)]
    if chronology:
        earliest = wod("earliest-wod", "Økta i dag klokka ni")
        later_today = wod("later-today-wod", "Økta i dag klokka atten")
        future = wod("future-wod", "Økta neste veke")
        overdue = wod("overdue-wod", "Utgått økt frå førre veke")
        assigned = lambda id_, entry, day, hour: dict(assignment(id_,entry,"assigned"),scheduled_date=day,scheduled_time=hour)
        assignments = [
            assigned("recently-created",future,"2026-12-17","08:00"),
            assigned("old",overdue,"2026-12-05","12:00"),
            assigned("late-today",later_today,"2026-12-10","18:00"),
            assigned("early-today",earliest,"2026-12-10","09:00"),
            *assignments,
        ]
    program_session=dict(id=TRAINING,program_id=PLAN,title="Programdag",status="planned",wod_id=plan_wod["id"],session_kind="training",week_no=1,day_no=4,sequence_no=1,archived_at=None,workout_snapshot={"wod_title":plan_wod["name"]})
    requests, errors, reads, writes, scoped=[],[],[],[],[]
    feedback_sends=[]
    prior_feedback=dict(id="old-message",body="Syntetisk tidlegare råd",dosing="discuss",created_at=NOW.isoformat())
    def route(r):
        req=r.request;u=urlparse(req.url);name=u.path.rsplit("/",1)[-1];q=parse_qs(u.query)
        if req.url.startswith(ORIGIN+"/"):return r.continue_()
        if u.hostname!=SYNTH:requests.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        if req.method=="POST" and name in ("get_member_workout_leaderboard","get_pt_intake_request_state"):return reply([] if name=="get_member_workout_leaderboard" else "not_requested")
        if req.method=="POST" and name=="get_pt_wod_result":
            body=req.post_data_json;reads.append(body)
            if body!={"p_assignment_id":DONE,"p_program_session_id":None}:return reply({"message":"Wrong synthetic reference"},403)
            if outcome!='incomplete':
                return reply(dict(id=LOG,title=done_wod["name"],format="For Time",workout_date="2026-12-10",score_time_seconds=180,result_data={"completion_status":"time_cap" if outcome=="cap" else "incomplete","completed":True,"time_cap_reached":True,"participation_verified":"individual"}))
            return reply(dict(id=LOG,title=done_wod["name"],format="AMRAP",workout_date="2026-12-10",score_rounds=3,result_data={"completion_status":"incomplete","completed":False,"participation_verified":"individual","split_seconds":[40,44]}))
        if check_feedback and req.method=="POST" and name=="send_pt_wod_feedback":
            feedback_sends.append(req.post_data_json)
            if len(feedback_sends)==1:return reply({"message":"Syntetisk sendefeil"},403)
            return reply("new-message")
        if check_feedback and req.method=="GET" and name=="pt_wod_feedback":
            assert q.get("assignment_id")==["eq."+DONE],q
            return reply({"message":"Syntetisk lesefeil"},500) if len(feedback_sends)==2 else reply([prior_feedback])
        if req.method!="GET":writes.append((req.method,name));return reply({},403)
        if name=="user":return reply(user)
        if name=="profiles":
            if q.get("role")==["eq.member"]:return reply([customer])
            return reply(actor if scalar else [actor])
        if name=="member_preferences":
            prefs={"preferred_display_mode":"advanced"};return reply(prefs if scalar else [prefs])
        if name=="pt_programs":return reply([] if empty else [plan])
        if name=="pt_program_sessions":return reply([] if empty else [program_session])
        if name=="wods":return reply([active_wod,done_wod,plan_wod])
        if name=="pt_wod_assignments" and q.get("member_id")==["eq."+CLIENT]:
            scoped.append(q)
            return reply([] if empty else assignments)
        return reply(None if scalar else [])
    context.route("**/*",route)
    page=context.new_page()
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde").get_by_role("button",name="WOD-ar / resultat",exact=True).tap()
    hub=page.get_by_role("region",name="PT-tildelte WOD-ar for Syntetisk kunde")
    expect(hub.get_by_role("heading",name="WOD-ar og resultat")).to_be_visible()
    assign=hub.get_by_role("button",name="Tildel WOD",exact=True)
    expect(assign).to_have_count(1)
    active=hub.get_by_role("button",name="Aktive tildelingar",exact=True)
    expect(active).to_be_enabled()
    assert not reads,reads
    expect(hub.get_by_text("Framand treningshistorikk")).to_have_count(0)
    for title in ("Resultat frå direkte tildelingar","WOD-ar i PT-planar","Klare og pågåande tildelingar"):
        expect(hub.get_by_role("region",name=title)).to_have_count(0)
    if width<700:
        bounds=hub.bounding_box()
        footer=page.get_by_role("navigation",name="Hovudnavigasjon").bounding_box()
        overflow=hub.evaluate("""e=>{const rows=[];for(let n=e;n;n=n.parentElement)if(n===document.scrollingElement||['auto','scroll'].includes(getComputedStyle(n).overflowY))rows.push(n.scrollHeight-n.clientHeight);return rows}""")
        assert bounds["y"]+bounds["height"]<=footer["y"]+1 and all(v<=2 for v in overflow),(width,empty,bounds,footer,overflow)
    if chronology:
        expect(active).to_contain_text(earliest["name"],timeout=2500)
        active.tap()
        lane=hub.get_by_role("region",name="Klare og pågåande tildelingar")
        assert lane.locator(".ptfollow-wod-main strong").all_text_contents() == [
            earliest["name"],later_today["name"],future["name"],active_wod["name"],overdue["name"]
        ]
        assert not errors and not writes and not requests,(errors,writes,requests)
        print(f"{width}×{height}: active assignments in next actionable order",flush=True)
        context.close()
        return
    if os.getenv("PT_HUB_CAPTURE") and not empty:
        page.screenshot(path=os.path.join(os.environ["PT_HUB_CAPTURE"],f"pt-wod-hub-{width}.png"))
    assign.tap()
    dialog=page.get_by_role("dialog",name="Tildel WOD til Syntetisk kunde")
    expect(dialog).to_be_visible()
    dialog.get_by_role("button",name="Lukk").tap()
    expect(dialog).to_have_count(0)
    active.tap()
    lane=hub.get_by_role("region",name="Klare og pågåande tildelingar")
    expect(lane).to_contain_text("Ingen aktive WOD-tildelingar." if empty else active_wod["name"])
    results=hub.get_by_role("button",name="Resultat",exact=True)
    results.tap()
    expect(lane).to_have_count(0)
    result_lane=hub.get_by_role("region",name="Resultat frå direkte tildelingar")
    expect(result_lane).to_contain_text("Ingen registrerte tildelingar." if empty else done_wod["name"])
    if not empty:
        assert not reads
        result_lane.get_by_role("button",name="Sjå resultat").tap()
        expect(page.get_by_role("heading",name=done_wod["name"])).to_be_visible()
        expect(page.get_by_role("button",name="Lukk resultat")).to_be_visible()
        if outcome!='incomplete':
            view=page.locator(".ptreview")
            expect(view.locator('[aria-label="Gjennomføringsstatus"]')).to_have_text("Tidsgrense nådd" if outcome=="cap" else "Delvis gjennomført")
            expect(view.get_by_text("Medgått tid",exact=True)).to_be_visible()
            expect(view.get_by_text("Fullført",exact=True)).to_have_count(0)
        if check_feedback:
            view=page.locator(".ptreview")
            expect(view.locator('[aria-label="Gjennomføringsstatus"]')).to_have_text("Delvis gjennomført")
            evidence=view.get_by_text("Øktdetaljar",exact=True)
            expect(view.get_by_text("Rundetider og disponering",exact=True)).not_to_be_visible()
            expect(view.get_by_text("Syntetisk tidlegare råd",exact=True)).not_to_be_visible()
            cta=view.get_by_role("button",name="Gje tilbakemelding",exact=True)
            assert cta.bounding_box()["y"]<evidence.bounding_box()["y"]
            cta.tap()
            note=view.get_by_role("textbox",name="Personleg tilbakemelding")
            send=view.get_by_role("button",name="Send til kunden")
            expect(send).to_be_disabled()
            message="Prøv ein rolegare start i neste økt."
            note.fill(message)
            view.get_by_role("button",name="Lukk kladden").tap()
            expect(view.get_by_text("Kladd · ikkje sendt")).to_be_visible()
            view.get_by_role("button",name="Hald fram med kladden").tap()
            expect(note).to_have_value(message)
            send.tap()
            confirm=page.get_by_role("alertdialog",name="Send tilbakemelding?")
            confirm.get_by_role("button",name="Avbryt").tap()
            assert not feedback_sends
            send.tap()
            confirm.get_by_role("button",name="Send",exact=True).tap()
            expect(view.get_by_role("alert")).to_contain_text("Syntetisk sendefeil")
            expect(note).to_have_value(message)
            send.tap()
            confirm.get_by_role("button",name="Send",exact=True).tap()
            expect(view.get_by_text("Tilbakemeldinga er sendt",exact=False)).to_contain_text("kunne ikkje oppdaterast")
            expect(note).not_to_be_visible()
            view.get_by_role("button",name="Gje tilbakemelding",exact=True).tap()
            expect(note).to_have_value("")
            assert len(feedback_sends)==2 and feedback_sends==[dict(p_feedback_text=message,p_dosing="discuss",p_assignment_id=DONE,p_program_session_id=None)]*2, feedback_sends
        page.get_by_role("button",name="Lukk resultat").tap()
        expect(result_lane).to_contain_text(done_wod["name"])
    hub.get_by_role("button",name="WOD-ar i planen",exact=True).tap()
    expect(hub.get_by_role("region",name="WOD-ar i PT-planar")).to_contain_text("Ingen WOD-ar i PT-planane." if empty else plan_wod["name"])
    hub.get_by_role("button",name="Treningsfordeling",exact=True).tap()
    expect(hub.get_by_role("region",name="Treningsfordeling")).to_be_visible()
    expect(hub.get_by_text("Hentar dokumenterte PT-resultat …",exact=True)).to_have_count(0)
    assert len(reads)==(0 if empty else 2),reads
    assert scoped and not errors and not writes and not requests,(errors,writes,requests)
    print(f"{width}×{height}, {'empty' if empty else 'filled'}: compact hub, exact result, plan and explicit analysis OK; no fixture boundary escapes",flush=True)
    context.close()

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for viewport,empty in [((320,568),False),((390,844),False),((390,844),True),((1280,900),False)]:
            test(browser,viewport,empty,check_feedback=viewport in ((390,844),(1280,900)) and not empty)
        test(browser,(390,844),False,outcome="cap")
        test(browser,(1280,900),False,outcome="partial_after_cap")
        test(browser,(390,844),False,chronology=True)
        test(browser,(1280,900),False,chronology=True)
        browser.close()
