"""Built app fixture for alert outages and recovery. No production requests."""
import base64
import json
import os
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("FORM_PORT", "4215")
HOST = "formwerk-audit.supabase.test"
ACTOR, CLIENT = ("00000000-0000-4000-8000-000000000501",
                 "00000000-0000-4000-8000-000000000502")

def encode(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")

def test(browser, size, count):
    width, height = size
    ctx = browser.new_context(viewport={"width": width, "height": height},
                              has_touch=True, locale="nn-NO", service_workers="block")
    user = dict(id=ACTOR, aud="authenticated", role="authenticated", email="fixture@example.test",
                created_at="2026-01-01T00:00:00Z", app_metadata={"provider":"email"}, user_metadata={}, identities=[])
    exp = int(time.time()) + 3600
    auth = dict(access_token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":ACTOR,"exp":exp})+".fixture",
                refresh_token="fixture", token_type="bearer", expires_at=exp, expires_in=3600, user=user)
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    customer = dict(id=CLIENT, display_name="Syntetisk kunde", active=True, membership_status="approved", role="member")
    actor = {**customer, "id":ACTOR, "display_name":"Syntetisk PT", "role":"admin"}
    feed = [dict(id=f"synthetic-notice-{index}", title="Statussvar frå testkunden"+(f" {index}" if index else ""), body="Syntetisk økt",
        category="pt", href="pt-client:"+CLIENT, is_read=False, created_at="2026-12-10T09:00:00Z",
        priority="normal", requires_ack=False, requires_action=True, status="open", expires_at=None, archived_at=None) for index in range(count)]
    restored = False
    outside, writes, errors = [], [], []

    def route(r):
        req = r.request
        u = urlparse(req.url)
        endpoint, query = u.path.rsplit("/", 1)[-1], parse_qs(u.query)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if u.hostname != HOST:
            outside.append(u.hostname)
            return r.abort()
        def reply(data, status=200):
            return r.fulfill(status=status, content_type="application/json", body=json.dumps(data), headers={
                "access-control-allow-origin":"*", "access-control-allow-headers":"*",
                "access-control-allow-methods":"GET,HEAD,POST,OPTIONS", "content-range":"*/0"})
        single = "object" in req.headers.get("accept", "")
        if req.method in ("OPTIONS", "HEAD"): return reply([])
        if req.method == "POST" and endpoint in ("get_member_workout_leaderboard","get_pt_intake_request_state"):
            return reply([] if endpoint == "get_member_workout_leaderboard" else "not_requested")
        if req.method != "GET":
            writes.append((req.method, endpoint))
            return reply({}, 403)
        if endpoint == "user": return reply(user)
        if endpoint == "profiles":
            if query.get("role") == ["eq.member"]: return reply([customer])
            return reply(actor if single else [actor])
        if endpoint == "member_preferences":
            prefs = {"preferred_display_mode":"advanced"}
            return reply(prefs if single else [prefs])
        if endpoint == "notifications":
            assert query.get("recipient_id") == ["eq."+ACTOR], query
            if query.get("select", [""])[0].startswith("id,href"): return reply([])
            return reply(feed) if restored else reply({"message":"Syntetisk tilkoplingsfeil"}, 403)
        return reply(None if single else [])

    ctx.route("**/*", route)
    page = ctx.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(ORIGIN+"/Garasjegym/", wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog", name="Vel aktiv PT-kunde").get_by_role("button", name="Syntetisk kunde", exact=False).tap()
    panel = page.locator(".notification-context").filter(has_text="PT-varslingar")
    expect(panel.get_by_text("Varslingane er ikkje tilgjengelege akkurat no.")).to_be_visible()
    badge = panel.locator(".notification-context-head span")
    expect(badge).to_have_text("–")
    retry = panel.get_by_role("button", name="Oppdater varsel")
    assert retry.bounding_box()["height"] >= 44
    assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.get_by_role("button", name="Varslingssenter", exact=True).tap()
    inbox = page.get_by_role("dialog", name="Varslingssenter")
    expect(inbox.get_by_text("Talet på varsel er ikkje stadfesta.")).to_be_visible()
    expect(inbox.get_by_text("Alt er ryddig")).to_have_count(0)
    inbox.get_by_role("button", name="Lukk varslingssenter").tap()
    restored = True
    retry.tap()
    if not count:
        expect(panel).to_have_count(0)
    else:
        expect(panel.get_by_role("button", name="Opna varsel: Statussvar frå testkunden", exact=True)).to_be_visible()
        expect(badge).to_have_text(str(count)+("+" if count==100 else ""))
        expect(panel.get_by_role("button", name="Opna varsel:", exact=False)).to_have_count(min(count, 4))
        expect(panel.get_by_text("Varslingane er ikkje tilgjengelege akkurat no.")).to_have_count(0)
    assert not writes and not outside and not errors, (writes, outside, errors)
    print(f"PASS {width}×{height}: unavailable badge and verified retry ({count} alerts)", flush=True)
    ctx.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("FORM_CHROME"), args=["--no-sandbox","--disable-dev-shm-usage"])
        for size, count in [((320,568),0),((390,844),1),((1280,900),1),((390,844),6),((390,844),100)]:
            test(browser, size, count)
        browser.close()
