"""Synthetic PT Studio mobile journey. No production requests."""
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

# Reuse the signed-in synthetic actor and isolated base used by the adjacent staff gate.
from pathlib import Path
from runpy import run_path
fixtures = run_path(str(Path(__file__).with_name("pt-staff-completion-browser-test.py")))
ORIGIN, SYNTH, STAFF, MEMBER, PLAN, SLOT, FOREIGN, NOW, encode = [
    fixtures[key] for key in ("ORIGIN", "SYNTH", "STAFF", "MEMBER", "PLAN", "SLOT", "FOREIGN", "NOW", "encode")
]
BASELINE = os.getenv("PT_APPOINTMENT_BASELINE") == "1"
WEEK_BASELINE = os.getenv("PT_WEEK_BASELINE") == "1"
APPOINTMENT="00000000-0000-4000-8000-000000000605"
WOD="00000000-0000-4000-8000-000000000606"


def test(browser, case):
    context = browser.new_context(viewport={"width":390,"height":844}, timezone_id="Europe/Oslo", has_touch=True, service_workers="block")
    member={"id":MEMBER,"role":"member","display_name":"Syntetisk kunde","active":True,"membership_status":"approved"}
    staff={**member,"id":STAFF,"role":"admin","display_name":"Syntetisk PT"}
    user={"id":STAFF,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"identities":[]}
    exp=int(max(time.time(),NOW.timestamp()))+3600
    token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":STAFF,"aud":"authenticated","role":"authenticated","exp":exp})+".fixture"
    auth={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")

    plan_mode=case.startswith("plan-")
    shortcut=case.startswith("shortcut-")
    week_mode=case.startswith("week-")
    plan={"id":PLAN,"client_id":MEMBER,"status":"active","archived_at":None,"title":"Syntetisk treningsplan","start_date":"2026-12-07","weeks":3,"flow_unlock_mode":"open"}
    appointment={"id":APPOINTMENT,"client_id":MEMBER,"title":"Syntetisk avtale","starts_at":"2026-12-09T16:00:00+00:00","duration_minutes":45,"status":"planned","attendance_status":"scheduled"}
    selected_wod={"id":WOD,"name":"Syntetisk WOD","format":"AMRAP","duration_minutes":8,"movements":"Ro","is_published":True}
    reads=[]
    writes, errors, off = [], [], []
    def route(r):
        req=r.request; url=urlparse(req.url); table=url.path.rsplit("/",1)[-1]; query=parse_qs(url.query)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if url.hostname!=SYNTH: off.append(req.url); return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD": return reply([])
        if req.method=="POST" and table=="get_member_workout_leaderboard": return reply([])
        if req.method=="POST" and table=="get_pt_intake_request_state": return reply("not_requested")
        if req.method=="POST" and table in ("pt_wod_assignments","pt_program_sessions"):
            assert table==("pt_program_sessions" if plan_mode else "pt_wod_assignments"),table
            assert query.get("select")==["id"],query
            payload=req.post_data_json
            writes.append(payload)
            if week_mode:
                assert scalar and not isinstance(payload,list) and payload["member_id"]==MEMBER and payload["assigned_by"]==STAFF,payload
                assert payload["wod_id"]==WOD and payload["scheduled_time"]=="17:15" and payload["due_date"]=="2026-12-12",payload
                if case=="week-wrong": return reply({"id":FOREIGN},201)
                if case=="week-lost": return reply({"message":"Syntetisk kvittering mista"},500)
                return reply({"id":payload["id"]},201)
            if BASELINE or case.endswith("wrong"):return reply([{"id":FOREIGN}],201)
            if case.endswith("unconfirmed"):return reply([],201)
            return reply([{"id":row["id"]} for row in payload],201)
        if req.method!="GET": off.append((req.method,table)); return reply({},403)
        if table=="user":return reply(user)
        if table=="profiles":return reply([member] if query.get("role")==["eq.member"] or week_mode and not scalar else staff if scalar else [staff])
        if table=="member_preferences":
            pref={"preferred_display_mode":"advanced"}
            return reply(pref if scalar else [pref])
        if table=="pt_programs": return reply(plan if scalar else [plan])
        if table=="pt_program_sessions": return reply([])
        if table=="wods":return reply([selected_wod])
        if week_mode and table=="pt_wod_assignments" and "id,status,scheduled_date" in query.get("select",[""])[0]:
            assert query.get("member_id")==["eq."+MEMBER] and query.get("wod_id")==["eq."+WOD],query
            persisted=[writes[0]] if writes and case=="week-lost" else []
            return reply(persisted[0] if scalar and persisted else None if scalar else persisted)
        if table=="pt_sessions":
            if "id" in query:
                reads.append(query)
                assert query.get("id")==["eq."+APPOINTMENT] and query.get("client_id")==["eq."+MEMBER],query
                def one(row): return reply(row if scalar else [row])
                if case in ("moved","shortcut-moved"): return one({**appointment,"starts_at":"2026-12-09T18:00:00+00:00"})
                if case=="cancelled": return reply(None if scalar else [])
                if case=="foreign": return one({**appointment,"id":FOREIGN})
                return one({**appointment,"starts_at":"2026-12-09T16:00:00Z"})
            return reply([appointment])
        return reply(None if scalar else [])

    context.route("**/*",route)
    page=context.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    if week_mode:
        page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="WOD-bibliotek",exact=True).tap()
        page.get_by_role("button",name="Handlingar: Syntetisk WOD",exact=True).tap()
        page.get_by_role("dialog",name="Handlingar for Syntetisk WOD").get_by_role("button",name="Tildel til kunde",exact=True).tap()
        dialog=page.get_by_role("dialog",name="Planlegg WOD-veka")
        dialog.get_by_role("combobox",name="Kunde",exact=True).select_option(MEMBER)
        dialog.locator('input[type="time"]').fill("17:15")
        dialog.get_by_label("Frist (valfri)",exact=True).fill("2026-12-12")
        note=dialog.get_by_role("textbox",name="PT-notat")
        note.fill("Same kladd ved ny kontroll")
        save=dialog.get_by_role("button",name="Tildel økt",exact=True)
        save.tap()
        if WEEK_BASELINE or case=="week-correct":
            expect(dialog.get_by_role("status").filter(has_text="er tildelt.")).to_be_visible()
        else:
            expect(dialog.get_by_role("alert")).to_contain_text("Tildelinga vart ikkje stadfesta")
            expect(dialog.get_by_role("status").filter(has_text="er tildelt.")).to_have_count(0)
            expect(note).to_have_value("Same kladd ved ny kontroll")
            if case=="week-lost":
                save.tap()
                expect(dialog.get_by_role("status").filter(has_text="er tildelt.")).to_be_visible()
        assert len(writes)==1 and not errors and not off,(writes,errors,off)
        print(f"{case}: "+("baseline falsely reports success for wrong calendar acknowledgement" if WEEK_BASELINE else "verified calendar assignment/retry without double write"),flush=True)
        context.close()
        return
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    if shortcut:
        now=page.get_by_role("region",name="Neste handling")
        expect(now.get_by_role("button",name="PT-avtalar",exact=True)).to_have_count(0)
        now.get_by_role("button",name="Tildel WOD til timen",exact=True).tap()
    else:
        page.get_by_role("button",name="Tildel WOD",exact=True).first.tap()
    dialog=page.get_by_role("dialog",name="Tildel WOD til Syntetisk kunde")
    dialog.get_by_role("button",name="Syntetisk WOD",exact=False).tap()
    dialog.get_by_role("button",name="Bruk val (1)",exact=True).tap()
    if plan_mode:
        dialog.get_by_role("button",name="Treningsplan",exact=True).tap()
    else:
        select=dialog.get_by_role("combobox",name="PT-avtale")
        if shortcut:
            expect(dialog.get_by_role("group",name="Tildelingstype")).to_have_count(0)
            expect(select).to_be_disabled()
            expect(select).to_have_value(APPOINTMENT)
        else:
            dialog.get_by_role("button",name="Eksisterande PT-avtale",exact=True).tap()
            select.select_option(APPOINTMENT)
        expect(select.locator("option:checked")).to_contain_text("17:00")
    note=dialog.get_by_role("textbox",name="PT-notat (valfritt)")
    note.fill("Behald dette i kladden")
    dialog.get_by_role("button",name="Stadfest tildeling",exact=True).tap()
    if BASELINE or case in ("correct","plan-correct","shortcut-correct"):
        expect(dialog).to_have_count(0)
        assert len(reads)==(0 if plan_mode else 1) and len(writes)==1 and len(writes[0])==1,(reads,writes)
        sent=writes[0][0]
        assert sent["wod_id"]==WOD and sent["coach_note"]=="Behald dette i kladden",sent
        if plan_mode: assert sent["program_id"]==PLAN and sent["status"]=="planned",sent
        else: assert sent["member_id"]==MEMBER and sent["linked_session_id"]==APPOINTMENT,sent
        if not BASELINE: assert sent["id"]!=FOREIGN,sent
        print("Baseline reproduced: success on unrelated acknowledgement" if BASELINE else f"{case}: exact assigned ID confirmed",flush=True)
    elif case.endswith(("wrong","unconfirmed")):
        expect(dialog.get_by_role("alert")).to_contain_text("Lagringa vart ikkje stadfesta")
        expect(note).to_have_value("Behald dette i kladden")
        expect(dialog.get_by_role("button",name="Stadfest tildeling",exact=True)).to_be_disabled()
        assert len(writes)==1 and writes[0][0]["id"]!=FOREIGN,writes
        print(f"{case}: ambiguous acknowledgement never reports success or allows a blind retry",flush=True)
    else:
        expect(dialog.get_by_role("alert")).to_contain_text("Tidspunktet er endra" if case in ("moved","shortcut-moved") else "PT-avtalen er ikkje lenger tilgjengeleg")
        expect(select).to_have_value(APPOINTMENT)
        expect(note).to_have_value("Behald dette i kladden")
        assert not writes and len(reads)==1,(writes,reads)
        print(f"{case}: stale or wrong appointment refused; selection stays open",flush=True)
    assert not errors and not off,(errors,off)
    context.close()


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for case in (["baseline"] if BASELINE else ["week-wrong"] if WEEK_BASELINE else ["correct","moved","cancelled","foreign","direct-wrong","direct-unconfirmed","plan-correct","plan-wrong","plan-unconfirmed","week-correct","week-wrong","week-lost","shortcut-correct","shortcut-moved"]): test(browser,case)
        browser.close()
