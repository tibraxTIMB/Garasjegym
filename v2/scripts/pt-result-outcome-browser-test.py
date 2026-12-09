"""Built coach workspace; synthetic intercepted results behind exact scoped RPC only."""
import base64
import datetime as dt
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("FORM_PORT", "4236")
SYNTH = "formwerk-audit.supabase.test"
NOW = dt.datetime(2026, 12, 9, 13, tzinfo=dt.timezone.utc)
uid = lambda n: f"00000000-0000-4000-8000-{n:012}"
COACH, MEMBER, OTHER, PLAN, PROGRAM = map(uid, range(1, 6))
cases = [
    (uid(10), uid(20), uid(30), "Delvis tildeling", {"completion_status": "incomplete"}, "Delvis gjennomført"),
    (uid(11), uid(21), uid(31), "Tidsgrense tildeling", {"completion_status": "time_cap", "time_cap_reached": True}, "Tidsgrense nådd"),
    (uid(12), uid(22), uid(32), "Uverifisert tildeling", {}, "Resultatstatus ikkje stadfesta"),
    (uid(13), uid(23), uid(33), "Feilknytt tildeling", {"completion_status": "completed"}, None),
    (uid(14), None, uid(34), "Tildeling utan logg", {}, None),
    (PROGRAM, uid(25), uid(35), "Fullført programøkt", {"completion_status": "completed"}, "Fullført"),
]


def b64(obj):
    return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")


def exercise_case(browser):
    reads, feedback, denied, page_errors = [], [], [], []
    user = dict(id=COACH, aud="authenticated", role="authenticated", email="coach@example.test",
                created_at="2026-12-01T00:00:00Z", app_metadata={"provider": "email"}, user_metadata={}, identities=[])
    expiry = int(max(time.time(), NOW.timestamp())) + 3600
    token = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": COACH, "aud": "authenticated", "role": "authenticated", "exp": expiry}) + ".fixture"
    auth = dict(access_token=token, refresh_token="fixture", token_type="bearer", expires_at=expiry, expires_in=3600, user=user)
    member = dict(id=MEMBER, display_name="Syntetisk kunde", role="member", active=True, membership_status="approved")
    other = {**member, "id": OTHER, "display_name": "Privat annan person"}
    wods = [dict(id=wid, name=title, format="AMRAP", is_published=True, is_archived=False, timer_settings={"workout_schema": {"format": "AMRAP", "items": []}}) for _, _, wid, title, _, _ in cases]
    assignments = [
        dict(id=ref, member_id=MEMBER, workout_log_id=log, wod_id=wid, wods=wod, status="completed", completed_at="2026-12-09T10:00:00Z")
        for (ref, log, wid, _, _, _), wod in zip(cases[:-1], wods)
    ]
    program = dict(id=PROGRAM, program_id=PLAN, status="completed", workout_log_id=cases[-1][1], wod_id=cases[-1][2],
                   title=cases[-1][3], sequence_no=1, week_no=1, day_no=1, session_kind="training", archived_at=None)
    authorized = {ref: (log, wid, title, result) for ref, log, wid, title, result, _ in cases if log}

    def route(r):
        req = r.request
        u = urlparse(req.url)
        if req.url.startswith(ORIGIN + "/"):
            return r.continue_()
        if u.hostname != SYNTH:
            denied.append(("outside audit", u.hostname))
            return r.abort()

        def reply(data, code=200):
            return r.fulfill(status=code, content_type="application/json", body=json.dumps(data),
                             headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*",
                                      "access-control-allow-methods": "GET,HEAD,POST,OPTIONS", "content-range": "*/0"})

        q = parse_qs(u.query)
        name = u.path.rsplit("/", 1)[-1]
        single = "object" in req.headers.get("accept", "")
        if req.method == "OPTIONS":
            return reply({})
        if req.method == "HEAD":
            return reply([])
        if name == "get_member_workout_leaderboard":
            return reply([])
        if name == "get_pt_intake_request_state":
            return reply("not_requested")
        if name == "get_pt_wod_result" and req.method == "POST":
            ref = req.post_data_json
            reads.append(ref)
            link = ref.get("p_assignment_id") or ref.get("p_program_session_id")
            if link not in authorized or bool(ref.get("p_assignment_id")) == bool(ref.get("p_program_session_id")):
                denied.append(ref)
                return reply({}, 403)
            log, wid, title, result = authorized[link]
            return reply(dict(id=uid(99) if link == cases[3][0] else log, source_wod_id=wid, title=title,
                              workout_date="2026-12-09", format="AMRAP", score_rounds=1, result_data=result))
        if req.method != "GET":
            denied.append((req.method, name))
            return reply({}, 403)
        if name == "user":
            return reply(user)
        if name == "profiles":
            if q.get("role") == ["eq.member"]:
                return reply([member, other])
            me = {**member, "id": COACH, "role": "admin", "display_name": "Syntetisk PT"}
            return reply(me if single else [me])
        if name == "member_preferences":
            return reply({"preferred_display_mode": "advanced"} if single else [{"preferred_display_mode": "advanced"}])
        if name == "pt_programs":
            return reply([dict(id=PLAN, client_id=MEMBER, title="Syntetisk plan", status="active", start_date="2026-12-07", weeks=4, archived_at=None)])
        if name == "pt_program_sessions":
            return reply([program])
        if name == "pt_wod_assignments":
            return reply(assignments if q.get("member_id") == ["eq." + MEMBER] else [])
        if name == "pt_wod_feedback":
            feedback.append(q)
            return reply([])
        if name == "wods":
            return reply(wods)
        return reply(None if single else [])

    ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="nn-NO",
                              timezone_id="Europe/Oslo", has_touch=True, service_workers="block")
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token'," + json.dumps(json.dumps(auth)) + ")")
    ctx.route("**/*", route)
    page = ctx.new_page()
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN + "/Garasjegym/", wait_until="domcontentloaded")
    page.get_by_role("navigation", name="Hovudnavigasjon").get_by_role("button", name="Drift", exact=True).tap()
    page.get_by_role("button", name=re.compile("PT-kundar – dagleg oppfølging")).tap()
    page.get_by_role("dialog", name="Vel aktiv PT-kunde").get_by_role("button", name=re.compile("Syntetisk kunde")).tap()
    page.get_by_role("navigation", name="Oppfølging for Syntetisk kunde").get_by_role("button", name="WOD-ar / resultat").tap()
    listing = page.get_by_role("region", name="PT-tildelte WOD-ar for Syntetisk kunde")
    expect(listing.get_by_role("heading", name="Klare / pågåande WOD-ar")).to_be_visible()
    expect(listing.get_by_role("heading", name="Tildelingshistorikk")).to_have_count(0)
    listing.get_by_role("button", name="Resultat og historikk", exact=True).tap()
    expect(listing.get_by_role("heading", name="Tildelingshistorikk")).to_be_visible()
    expect(listing.get_by_role("heading", name="Klare / pågåande WOD-ar")).to_have_count(0)
    assert not reads and not feedback, (reads, feedback)

    for ref, log, _, title, _, label in cases:
        current = listing.locator("article.ptfollow-wod-row").filter(has_text=title)
        expect(current.locator(".ptfollow-status")).to_have_text("Resultat registrert" if log else "Resultat ikkje stadfesta")
        if not log:
            expect(current.get_by_role("button", name="Sjå resultat")).to_have_count(0)
            continue
        count = len(reads)
        current.get_by_role("button", name="Sjå resultat", exact=True).tap()
        review = page.locator(".ptreview")
        if label:
            expect(review.locator('[aria-label="Gjennomføringsstatus"]')).to_have_text(label)
        else:
            expect(review.get_by_role("alert")).to_contain_text("Resultatet samsvarar ikkje")
            expect(review.locator('[aria-label="Gjennomføringsstatus"]')).to_have_count(0)
        assert len(reads) == count + 1, reads
        expect(review.get_by_role("button", name="Lukk resultat")).to_be_visible()
        review.get_by_role("button", name="Lukk resultat").tap()
        expect(current.locator(".ptfollow-status")).to_have_text(label or "Resultat registrert")
        assert len(reads) == count + 1, reads
        expected = ({"p_assignment_id": None, "p_program_session_id": ref} if ref == PROGRAM
                    else {"p_assignment_id": ref, "p_program_session_id": None})
        assert reads[-1] == expected, reads
    listing.get_by_role("button", name="Aktive tildelingar", exact=True).tap()
    expect(listing.get_by_role("heading", name="Klare / pågåande WOD-ar")).to_be_visible()
    expect(listing.get_by_role("heading", name="Resultat frå treningsplanen")).to_have_count(0)
    assert len(reads) == len(feedback) == 5 and not denied and not page_errors, (reads, feedback, denied, page_errors)
    print("Coach History: neutral until requested; explicit partial/cap/unknown/full; mismatched log refused; exactly one scoped read per deliberate opening", flush=True)
    ctx.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("FORM_CHROME"), args=["--no-sandbox", "--disable-dev-shm-usage"])
    exercise_case(browser)
    browser.close()
