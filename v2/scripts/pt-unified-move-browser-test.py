"""Synthetic-only browser probe of both coach rescheduling entrances."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("FORM_PORT", "4186")
SYNTH = "formwerk-audit.supabase.test"
ACTOR, CLIENT, PLAN, SLOT, DONE = [f"00000000-0000-4000-8000-{n:012}" for n in range(1, 6)]
NOW = dt.datetime(2026, 12, 9, 13, 0, tzinfo=dt.timezone.utc)
VERSION = "2026-12-09T11:30:00+00:00"


def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


def test(browser, width):
    # Los Angeles device, but the plan always uses Oslo civil dates.
    context = browser.new_context(viewport={"width": width, "height": 740}, timezone_id="America/Los_Angeles", locale="nn-NO", service_workers="block", has_touch=True)
    user = {"id": ACTOR, "aud": "authenticated", "role": "authenticated", "email": "synthetic@example.test", "created_at": "2026-01-01T00:00:00Z", "app_metadata": {"provider": "email"}, "user_metadata": {}, "identities": []}
    expires = int(max(time.time(), NOW.timestamp())) + 3600
    token = encode({"alg": "HS256", "typ": "JWT"}) + "." + encode({"sub": ACTOR, "aud": "authenticated", "role": "authenticated", "exp": expires}) + ".fixture"
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token'," + json.dumps(json.dumps({
        "access_token": token, "refresh_token": "fixture", "token_type": "bearer", "expires_in": 3600, "expires_at": expires, "user": user,
    })) + ")")
    customer = {"id": CLIENT, "display_name": "Syntetisk kunde", "role": "member", "active": True, "membership_status": "approved"}
    plan = {"id": PLAN, "client_id": CLIENT, "title": "Syntetisk treningsplan", "status": "active", "start_date": "2026-12-07", "weeks": 2, "flow_unlock_mode": "open", "archived_at": None}
    original = {"id": SLOT, "program_id": PLAN, "title": "Flyttbar styrkeøkt", "status": "planned", "sequence_no": 2, "week_no": 1, "day_no": 3, "scheduled_date": "2026-12-09", "session_kind": "training", "estimated_minutes": 35, "archived_at": None, "workout_log_id": None, "updated_at": VERSION, "workout_snapshot": {"schedule_time": "17:20", "movements": [{"name": "Markløft", "reps": 6}], "pt_skill_parts": [{"concept_id": "fixture"}], "other": "bevar dette"}}
    done = {**original, "id": DONE, "title": "Utført styrkeøkt", "status": "completed", "sequence_no": 1, "workout_log_id": "fixture-log"}
    current = original.copy()
    writes, errors, foreign = [], [], []

    def route(r):
        req = r.request
        url = urlparse(req.url)
        if req.url.startswith(ORIGIN + "/"):
            return r.continue_()
        if url.hostname != SYNTH:
            foreign.append(req.url)
            return r.abort()

        def reply(data, status=200):
            return r.fulfill(status=status, content_type="application/json", body=json.dumps(data), headers={
                "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,HEAD,PATCH,OPTIONS,POST", "content-range": "*/0",
            })

        name = url.path.rsplit("/", 1)[-1]
        q = parse_qs(url.query)
        scalar = "object" in req.headers.get("accept", "")
        if req.method in ("OPTIONS", "HEAD"):
            return reply([] if req.method == "HEAD" else {})
        if req.method == "POST" and name == "get_member_workout_leaderboard":
            return reply([])
        if req.method == "POST" and name == "get_pt_intake_request_state":
            return reply("not_requested")
        if req.method == "PATCH" and name == "pt_program_sessions":
            payload = req.post_data_json
            writes.append((q, payload))
            guarded = all(q.get(k) == [v] for k, v in {
                "id": "eq." + SLOT, "program_id": "eq." + PLAN, "status": "eq.planned", "updated_at": "eq." + current["updated_at"],
                "workout_log_id": "is.null", "archived_at": "is.null",
                "week_no": "eq." + str(current["week_no"]), "day_no": "eq." + str(current["day_no"]),
                "scheduled_date": "eq." + current["scheduled_date"], "workout_snapshot->>schedule_time": "eq." + current["workout_snapshot"]["schedule_time"],
            }.items())
            if not guarded:
                return reply({"message": "Mangler eksakt oppdateringsvern"}, 409)
            assert payload["updated_at"] != current["updated_at"], payload
            current.update(payload)
            return reply({"id": SLOT} if scalar else [{"id": SLOT}])
        if req.method != "GET":
            writes.append((url.path, req.method))
            return reply({}, 403)
        if name == "user":
            return reply(user)
        if name == "profiles":
            if q.get("role") == ["eq.member"]:
                return reply([customer])
            me = {**customer, "id": ACTOR, "role": "admin", "display_name": "Syntetisk PT"}
            return reply(me if scalar else [me])
        if name == "member_preferences":
            prefs = {"preferred_display_mode": "advanced"}
            return reply(prefs if scalar else [prefs])
        if name == "pt_programs":
            return reply([plan])
        if name == "pt_program_sessions":
            if q.get("id") == ["eq." + SLOT] and q.get("program_id") == ["eq." + PLAN]:
                return reply(current if scalar else [current])
            return reply([done, current])
        return reply(None if scalar else [])

    context.route("**/*", route)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN + "/Garasjegym/", wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    picker = page.get_by_role("dialog", name="Vel aktiv PT-kunde")
    picker.get_by_role("button", name="Syntetisk kunde", exact=False).tap()
    page.get_by_role("navigation", name="Oppfølging for Syntetisk kunde").get_by_role("button", name="Treningsplan").tap()

    def open_menu(title):
        page.get_by_role("button", name="Handlingar for " + title).tap()
        return page.get_by_role("dialog", name="Øktmeny: " + title)

    complete = open_menu(done["title"])
    expect(complete.get_by_role("button", name="Flytt økt")).to_have_count(0)
    complete.get_by_role("button", name="Lukk", exact=True).tap()
    expect(page.get_by_role("button", name="Detaljar: " + original["title"])).to_contain_text("9. des. 2026")
    menu = open_menu(original["title"])
    menu.get_by_role("button", name="Flytt økt").tap()
    dialog = page.get_by_role("dialog", name="Flytt planøkt")
    expect(dialog).to_contain_text("Flyttbar styrkeøkt · Syntetisk kunde")
    date = dialog.get_by_label("Ny dato")
    clock = dialog.get_by_label("Klokkeslett (valfritt)")
    save = dialog.get_by_role("button", name="Lagre tidspunkt")
    expect(date).to_have_value("2026-12-09")
    expect(clock).to_have_value("17:20")
    expect(save).to_be_disabled()
    expect(dialog.get_by_label("Programveke")).to_have_count(0)
    assert save.bounding_box()["height"] >= 44
    assert dialog.evaluate("(d) => d.scrollWidth <= d.clientWidth + 1")
    date.fill("2026-12-26")
    save.tap()
    expect(dialog.get_by_role("alert")).to_be_visible()
    assert not writes
    date.fill("2026-12-17")
    clock.fill("20:05")
    expect(dialog).to_contain_text("Veke 2, dag 4")
    save.tap()
    expect(dialog).to_have_count(0)
    assert len(writes) == 1, writes
    assert current["scheduled_date"] == "2026-12-17" and current["week_no"] == 2 and current["day_no"] == 4, current
    assert current["workout_snapshot"] == {**original["workout_snapshot"], "schedule_time": "20:05"}
    assert current["workout_log_id"] is None and current["sequence_no"] == 2
    calendar = page.get_by_role("region", name="Treningskalender")
    expect(calendar.get_by_role("article").filter(has_text=original["title"])).to_contain_text("20:05")
    calendar.get_by_role("button", name="Flytt " + original["title"]).tap()
    expect(date).to_have_value("2026-12-17")
    # An older coach client can change the appointment without bumping updated_at.
    current.update(workout_snapshot={**current["workout_snapshot"], "schedule_time": "20:15"})
    clock.fill("20:45")
    save.tap()
    expect(dialog.get_by_role("alert")).to_contain_text("Økta er endra")
    assert len(writes) == 1, writes
    dialog.get_by_role("button", name="Oppdater planen").tap()
    expect(dialog).to_have_count(0)
    moved_card = calendar.get_by_role("article").filter(has_text=original["title"])
    expect(moved_card).to_contain_text("20:15")
    calendar.get_by_role("button", name="Flytt " + original["title"]).tap()
    expect(clock).to_have_value("20:15")
    date.fill("2026-12-18")
    save.tap()
    expect(dialog).to_have_count(0)
    assert len(writes) == 2 and "workout_snapshot" not in writes[1][1], writes
    expect(page.get_by_role("button", name="Detaljar: " + original["title"])).to_contain_text("18. des. 2026")
    assert current["scheduled_date"] == "2026-12-18" and current["day_no"] == 5
    assert current["workout_snapshot"] == {**original["workout_snapshot"], "schedule_time": "20:15"}
    assert not errors and not foreign, (errors, foreign)
    print(f"{width}px: plan and calendar share date/time editor; exact write, invalid/no-op and concurrent rejection passed", flush=True)
    context.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.getenv("FORM_CHROME"), args=["--no-sandbox", "--disable-dev-shm-usage"])
        for size in (320, 768):
            test(b, size)
        b.close()
