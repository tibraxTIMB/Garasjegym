"""Open group details from the actual built calendar with disposable fixtures."""
import base64
import datetime as dt
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:"+os.getenv("FORM_PORT","4270")
HOST="formwerk-audit.supabase.test"
def uid(n):return f"00000000-0000-4000-8000-{n:012}"
def enc(obj):return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")

def test(browser,size,staff,baseline=False,cancel_mode="success"):
    cx=browser.new_context(viewport={"width":size[0],"height":size[1]},locale="nn-NO",timezone_id="Europe/Oslo",service_workers="block")
    actor=uid(1 if staff else 2)
    user={"id":actor,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    expires=int(time.time())+3600
    auth={"access_token":enc({"alg":"HS256","typ":"JWT"})+"."+enc({"sub":actor,"exp":expires})+".fixture","refresh_token":"fixture","expires_at":expires,"expires_in":3600,"token_type":"bearer","user":user}
    cx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    person={"id":actor,"role":"admin" if staff else "member","display_name":"Prøvebrukar","active":True,"membership_status":"approved"}
    event={"id":uid(3),"title":"Trening, liten test av kapasitet.","type":"Gruppetime","capacity":12,"starts_at":"2026-12-11T09:00:00Z","duration_minutes":60,"description":"Time for å gjennomføra ein liten test av kapasitet. 4 × 4 min AMRAP.","wod_ids":[uid(4)],"published":True,"instructor_id":None,"cancelled_at":None,"prep_text":None,"main_text":None,"finish_text":None,"coach_notes":"Internt prøvenotat"}
    wod={"id":uid(4),"name":"Wilde Koloss","format":"AMRAP","duration_minutes":4,"movements":"5 burpees","timer_settings":{},"is_published":True,"is_archived":False}
    booking={"id":uid(5),"class_id":uid(3),"member_id":actor,"status":"confirmed","attendance_status":None}
    counts_broken=cancel_mode=="count-unavailable"
    mine_broken=cancel_mode=="own-unavailable"
    if counts_broken or cancel_mode in ("no-receipt","bad-receipt","missing-id"):booking["status"]="cancelled"
    off,errors,writes,attempts,reads=[],[],[],[],[]
    def route(r):
        req=r.request;url=urlparse(req.url);name=url.path.rsplit("/",1)[-1];q=parse_qs(url.query)
        if req.url.startswith(BASE+"/"):return r.continue_()
        if url.hostname!=HOST:off.append(req.url);return r.abort()
        def reply(data,status=200):return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        if req.method=="POST" and name=="get_class_attendance_counts":
            if counts_broken:return reply({"message":"Kapasitetsoppslag feila"},503)
            if cancel_mode=="count-unavailable":return reply([{"class_id":uid(3),"confirmed_count":12}])
            return reply([{"class_id":uid(3),"confirmed_count":int(booking["status"]=="confirmed")}])
        if req.method=="POST" and name=="get_member_workout_leaderboard":return reply([])
        if req.method=="POST" and name=="book_class":
            assert not staff and req.post_data_json=={"p_class_id":uid(3)}
            if cancel_mode=="no-receipt":
                attempts.append("book")
                return reply([])
            if cancel_mode=="bad-receipt":
                attempts.append("book")
                booking["status"]="waitlist"
                return reply([{"booking_id":booking["id"],"booking_status":"unknown"}])
            if cancel_mode=="missing-id":
                attempts.append("book")
                return reply([{"booking_status":"confirmed"}])
            status="waitlist" if cancel_mode=="count-unavailable" else "confirmed"
            booking["status"]=status;writes.append("book");return reply([{"booking_id":booking["id"],"booking_status":status}])
        if req.method=="POST" and name=="cancel_class" and cancel_mode=="staff-rejected":
            assert staff and req.post_data_json["p_class_id"]==uid(3)
            attempts.append("cancel-class");return reply({"message":"Prøveavslag: kan ikkje avlysa timen."},403)
        if req.method=="PATCH" and name=="class_bookings":
            assert not staff and q.get("id")==["eq."+uid(5)] and q.get("class_id")==["eq."+uid(3)]
            assert q.get("status")==["in.(confirmed,pending,waitlist)"] and q.get("select")==["id,status"]
            assert req.post_data_json=={"status":"cancelled"} and "return=representation" in req.headers.get("prefer","")
            attempts.append("unbook")
            if cancel_mode=="rejected":return reply({"message":"Prøveavslag: kan ikkje melda deg av."},403)
            if cancel_mode=="zero":return reply([])
            booking["status"]="cancelled";writes.append("unbook")
            row={"id":booking["id"],"status":booking["status"]}
            return reply([row])
        if req.method!="GET":off.append((req.method,req.url));return reply({},403)
        single="object" in req.headers.get("accept","")
        if name=="user":return reply(user)
        if name=="profiles":return reply(person if single else [person])
        if name=="classes":return reply(event if single else [event])
        if name=="class_bookings":
            if q.get("member_id")==["eq."+actor]:
                reads.append(booking["status"])
                if mine_broken:return reply({"message":"Påmeldingsoppslag feila"},503)
            return reply([booking] if q.get("member_id")==["eq."+actor] or staff else [])
        if name=="wods":return reply(wod if single else [wod])
        if name=="member_preferences":return reply({"preferred_display_mode":"advanced"} if single else [{"preferred_display_mode":"advanced"}])
        return reply(None if single else [])
    cx.route("**/*",route)
    page=cx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(dt.datetime(2026,12,10,10,tzinfo=dt.timezone.utc))
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    if size[0]>=1000:
        page.get_by_role("navigation",name="Hovudmeny").get_by_role("button",name="Timeplan og booking").click()
    else:
        page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Kalender").click()
    page.get_by_role("tab",name="Gruppetimar").click()
    card=page.get_by_role("button",name="Opne detaljar for Trening, liten test av kapasitet.")
    card.click()
    sheet=page.get_by_role("dialog",name="Detaljar om gruppetime")
    if cancel_mode in ("no-receipt","bad-receipt","missing-id"):
        original_read_count=len(reads)
        sheet.get_by_role("button",name="Meld på denne timen",exact=True).click()
        expect(sheet.get_by_role("alert")).to_have_text("Fekk ikkje stadfesting på påmeldinga. Sjekk status før du prøver igjen.")
        expect(page.get_by_text("Du er påmeld. Påmeldinga er lagra.",exact=True)).to_have_count(0)
        if cancel_mode=="bad-receipt":
            expect(sheet.get_by_text("Du står på venteliste",exact=True)).to_be_visible()
            expect(sheet.get_by_role("button",name="Meld deg av")).to_be_enabled()
        else:
            expect(sheet.get_by_role("button",name="Meld på denne timen",exact=True)).to_be_enabled()
        assert len(reads)>original_read_count and attempts==["book"] and not writes,(reads,attempts,writes)
        assert not errors and not off,(errors,off)
        print(size,cancel_mode,"PASS no false receipt, authoritative refresh, one attempt",flush=True)
        cx.close()
        return
    if cancel_mode in ("count-unavailable","own-unavailable"):
        if counts_broken:
            expect(sheet.get_by_text("Tal på påmelde ukjent")).to_be_visible()
            expect(sheet.get_by_text("0/12 påmelde")).to_have_count(0)
            expect(sheet.get_by_role("button",name="Meld på denne timen")).to_be_enabled()
        else:
            expect(sheet.get_by_text("1/12 påmelde")).to_be_visible()
            expect(sheet.get_by_text("Påmeldingsstatus ukjend")).to_be_visible()
            expect(sheet.get_by_role("button",name=re.compile("Meld på|Meld deg av"))).to_have_count(0)
        assert not writes,writes
        counts_broken=False
        mine_broken=False
        sheet.get_by_role("button",name="Prøv igjen",exact=True).click()
        expect(sheet.get_by_role("button",name="Prøv igjen",exact=True)).to_have_count(0)
        if cancel_mode=="count-unavailable":
            expect(sheet.get_by_text("12/12 påmelde")).to_be_visible()
            sheet.get_by_role("button",name="Meld på venteliste").click()
            expect(sheet.get_by_text("Du står på venteliste",exact=True)).to_be_visible()
            assert writes==["book"],writes
        else:
            expect(sheet.get_by_text("Du er påmeld",exact=True)).to_be_visible()
            expect(sheet.get_by_role("button",name="Meld deg av")).to_be_enabled()
            assert not writes,writes
        assert not errors and not off,(errors,off)
        print(size,cancel_mode,"PASS truthful state and retry; no unintended writes",flush=True)
        cx.close()
        return
    expect(sheet.get_by_text("1/12 påmelde")).to_be_visible()
    geom=sheet.evaluate("(el)=>({height:Math.round(el.getBoundingClientRect().height),scroll:el.scrollHeight-el.clientHeight, horizontal:el.scrollWidth-el.clientWidth})")
    print(f"{size} {'PT' if staff else 'medlem'} baseline={baseline}: {geom}",flush=True)
    if baseline:
        cx.close();return
    assert geom["height"]<=440 and geom["scroll"]<=2 and geom["horizontal"]<=2,geom
    expect(sheet.get_by_role("button",name="Lukk",exact=True)).to_be_visible()
    expect(sheet.get_by_text("Ikkje tildelt")).to_have_count(0)
    wod_link=sheet.get_by_role("button",name="Opne WOD-kortet: Wilde Koloss")
    expect(wod_link).to_be_visible()
    assert wod_link.evaluate("(el)=>el.getBoundingClientRect().height<=72")
    if staff:
        expect(sheet.get_by_text("Internt prøvenotat")).not_to_be_visible()
        expect(sheet.get_by_role("button",name="Avlys gruppetime")).not_to_be_visible()
        sheet.get_by_text("Administrasjon",exact=True).click()
        expect(sheet.get_by_text("Internt prøvenotat")).to_be_visible()
        expect(sheet.get_by_text("Påmelde og venteliste")).to_be_visible()
        expect(sheet.get_by_role("button",name="Møtt")).to_be_visible()
        sheet.get_by_role("button",name="Rediger gruppetime").click()
        expect(page.get_by_role("heading",name="Rediger gruppetime")).to_be_visible()
        expect(sheet).to_have_count(0)
        page.get_by_role("button",name="Avbryt endringar").click()
        card.click()
        sheet.get_by_text("Administrasjon",exact=True).click()
        sheet.get_by_role("button",name="Avlys gruppetime").click()
        confirm=page.get_by_role("alertdialog",name="Avlysa gruppetimen?")
        expect(confirm).to_be_visible()
        if cancel_mode=="staff-rejected":
            confirm.get_by_role("button",name="Avlys time",exact=True).click()
            expect(sheet.get_by_role("alert")).to_contain_text("Prøveavslag: kan ikkje avlysa timen.")
            assert attempts==["cancel-class"] and not writes
        else:confirm.get_by_role("button",name="Avbryt",exact=True).click()
        assert not writes
    else:
        expect(sheet.get_by_text("Administrasjon",exact=True)).to_have_count(0)
        expect(sheet.get_by_text("Internt prøvenotat")).to_have_count(0)
        sheet.get_by_role("button",name="Meld deg av").click()
        if cancel_mode in ("zero","rejected"):
            message="Kunne ikkje stadfesta avmeldinga." if cancel_mode=="zero" else "Prøveavslag: kan ikkje melda deg av."
            expect(sheet.get_by_role("alert")).to_contain_text(message)
            expect(sheet.get_by_text("Du er påmeld",exact=True)).to_be_visible()
            expect(sheet.get_by_text("Påmeldinga er avbestilt.",exact=True)).to_have_count(0)
            assert not writes and booking["status"]=="confirmed"
        else:
            expect(sheet.get_by_role("status").filter(has_text="Påmeldinga er avbestilt.")).to_be_visible()
            expect(sheet.get_by_text("0/12 påmelde")).to_be_visible()
            assert "cancelled" in reads and booking["status"]=="cancelled"
            sheet.get_by_role("button",name="Meld på denne timen").click()
            expect(sheet.get_by_text("Du er påmeld",exact=True)).to_be_visible()
            assert writes==["unbook","book"]
        assert attempts==["unbook"]
    wod_link.click()
    expect(page.get_by_role("heading",name="Wilde Koloss",exact=True).first).to_be_visible()
    assert not off and not errors,(off,errors)
    print("group details, available actions, WOD route and cancellation",cancel_mode,"passed with synthetic data",flush=True)
    cx.close()

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        if os.getenv("GROUP_BASELINE"):test(b,(320,568),True,baseline=True)
        else:
            for size,staff,mode in [((320,568),True,"success"),((390,844),True,"staff-rejected"),((390,844),False,"success"),((390,844),False,"zero"),((390,844),False,"rejected"),((1280,900),True,"success")]:test(b,size,staff,cancel_mode=mode)
            for mode in ("count-unavailable","own-unavailable"):
                for size in ((390,844),(1280,900)):
                    test(b,size,False,cancel_mode=mode)
            for mode in ("no-receipt","bad-receipt","missing-id"):
                for size in ((390,844),(1280,900)):
                    test(b,size,False,cancel_mode=mode)
