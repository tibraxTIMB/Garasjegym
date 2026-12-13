"""Real GarasjeGym app with a synthetic account and a single intercepted save.
Usage: compile with VITE_SUPABASE_URL=https://acta-composite-audit.supabase.test;
preview and set ACTA_PORT; optional CHROMIUM_PATH and ACTA_RED=1 on baseline.
"""
import base64
import copy
import json
import os
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("ACTA_PORT", "4216")
PROJECT = "acta-composite-audit.supabase.test"
ACTOR = "00000000-0000-4000-8000-000000000001"
LOG = "00000000-0000-4000-8000-000000000011"
WOD = "00000000-0000-4000-8000-000000000021"
TITLE = "Syntetisk teknikkøkt"
MOVES = ["Power Clean", "Hang Clean", "Jerk"]
SEQ = "1 × Power Clean → 1 × Hang Clean → 1 × Jerk"
STAMP = "2026-12-09T12:00:00.123456+00:00"
UPDATED = "2026-12-09T12:00:00.123457+00:00"
LONG_MARKER = "SYNTHETIC_HISTORY_MUST_NOT_BE_IN_REQUEST_URL"
PROFILE = {"id": ACTOR, "display_name": "ACTA-test", "role": "member", "active": True, "membership_status": "approved"}
USER = {"id": ACTOR, "aud": "authenticated", "role": "authenticated", "email": "fixture@example.test", "created_at": "2026-01-01T00:00:00Z", "app_metadata": {"provider": "email"}, "user_metadata": {}, "identities": []}

def token_part(value):
    return base64.urlsafe_b64encode(json.dumps(value, separators=(",", ":")).encode()).decode().rstrip("=")

def fixture(custom):
    steps = [{"name": name, "reps": 1} for name in MOVES]
    def recorded(n):
        return {"id": f"set-{n}", "set_number": n, "reps": 1, "load_kg": 25}
    exercise = "Trestegskompleks"
    rows = [{"id": "complex", "exercise_name": exercise, "sort_order": 1, "workout_sets": [recorded(1), recorded(2), recorded(3)]}] if custom else [
        {"id": "power", "exercise_name": MOVES[0], "sort_order": 1, "workout_sets": [recorded(1), recorded(2)]},
        {"id": "hang", "exercise_name": MOVES[1], "sort_order": 2, "workout_sets": []},
        {"id": "jerk", "exercise_name": MOVES[2], "sort_order": 3, "workout_sets": [recorded(3)]},
    ]
    snapshot = [{"block_id": "a", "exercise_name": row["exercise_name"], "sets": copy.deepcopy(row["workout_sets"]),
                 **({"is_complex": True, "complex_family": "custom", "complex_steps": steps} if custom else {})}
                for row in rows]
    rows.append({"id": "box", "exercise_name": "Box jump", "sort_order": len(rows) + 1, "workout_sets": [{"id": "box-set", "set_number": 1, "reps": 5, "height_cm": 60}]})
    snapshot.append({"block_id": "c", "exercise_name": "Box jump", "sets": [{"reps": 5, "height_cm": 60}]})
    data = {
        "elapsed_seconds": 341, "split_seconds": [240], "completed": False, "completion_status": "incomplete", "time_cap_reached": True,
        "block_primary_results": [{"block_id": "c", "type": "time", "value": 101, "unit": "s"}],
        "block_summary": [{"id": "a", "format": "EMOM", "elapsed": 240, "roundsCompleted": 2, "completed": False}, {"id": "c", "format": "For Time", "elapsed": 101, "completed": False}],
        "report_parts": [
            {"id": "a", "title": "Teknikk", "format": "EMOM", "formatLabel": "E2MOM", "intervalSeconds": 120, "seconds": 240, "rounds": 5, "items": [{"exercise_name": move, "reps": 1} for move in MOVES]},
            {"id": "c", "title": "Avslutning", "format": "For Time", "seconds": 101, "items": [{"exercise_name": "Box jump", "reps": 5}]},
        ],
        "wod_program_snapshot": {"id": WOD, "format": "Samansett økt", "synthetic_large_history": LONG_MARKER * 600},
        "exercise_results": snapshot,
        "complex_results": [{"name": exercise, "block_id": "a", "steps": steps, "completed": 3, "attempts": 3, "best_load_kg": 25}] if custom else [],
    }
    return {"id": LOG, "source_wod_id": WOD, "member_id": ACTOR, "title": TITLE, "workout_date": "2026-12-09",
            "format": "Samansett økt", "note": "Syntetiske data", "updated_at": STAMP, "result_data": data}, rows

def run(browser, width, height, *, custom, stale=False, red=False, bad_revision=None):
    context = browser.new_context(viewport={"width": width, "height": height}, has_touch=True, locale="nn-NO", timezone_id="Europe/Oslo", service_workers="block")
    log, exercises = fixture(custom)
    original = copy.deepcopy(log["result_data"])
    if bad_revision == "missing":
        log.pop("updated_at")
    elif bad_revision == "wrong-owner":
        log["member_id"] = "99999999-0000-4000-8000-000000000001"
    assert len(json.dumps(original)) > 24_000
    token = ".".join([token_part({"alg": "HS256", "typ": "JWT"}), token_part({"sub": ACTOR, "role": "authenticated", "exp": int(time.time()) + 3600}), "fixture"])
    session = {"access_token": token, "refresh_token": "synthetic-refresh", "token_type": "bearer", "expires_in": 3600, "expires_at": int(time.time()) + 3600, "user": USER}
    context.add_init_script("localStorage.setItem('sb-acta-composite-audit-auth-token'," + json.dumps(json.dumps(session)) + ")")
    writes, blocked, errors = [], [], []
    def handler(route):
        req = route.request
        if req.url.startswith(ORIGIN + "/"):
            return route.continue_()
        u = urlparse(req.url)
        if u.hostname != PROJECT:
            blocked.append(req.url.split("?")[0]); return route.abort()
        assert LONG_MARKER not in req.url, req.url[:160]
        q = parse_qs(u.query)
        single = "object" in req.headers.get("accept", "")
        def respond(value, status=200, headers=None):
            return route.fulfill(status=status, content_type="application/json", body=json.dumps(value), headers={
                "access-control-allow-origin": "*", "access-control-allow-methods": "GET,HEAD,POST,PATCH,OPTIONS",
                "access-control-allow-headers": "*", "access-control-expose-headers": "content-range", **(headers or {}),
            })
        if req.method == "OPTIONS":
            return respond({})
        if req.method == "HEAD":
            return route.fulfill(status=200, headers={"content-range": "0-0/1", "access-control-allow-origin": "*", "access-control-expose-headers": "content-range"}, body="")
        if req.method == "POST" and u.path == "/rest/v1/rpc/get_member_workout_leaderboard":
            return respond([])
        if req.method == "PATCH" and u.path == "/rest/v1/workout_logs":
            payload = req.post_data_json
            assert q.get("id") == ["eq." + LOG] and q.get("member_id") == ["eq." + ACTOR], q
            assert q.get("updated_at") == ["eq." + STAMP] and "result_data" not in q, q
            assert len(req.url) < 700, len(req.url)
            assert q.get("select") == ["id,member_id,updated_at,result_data"], q
            assert list(payload) == ["result_data"], payload
            patched = copy.deepcopy(payload["result_data"])
            correction = patched.pop("performed_emom_corrections")
            assert patched == original, patched
            writes.append(correction)
            if q["updated_at"] != ["eq." + log["updated_at"]]:
                return respond(None)
            log["result_data"] = payload["result_data"]
            log["updated_at"] = UPDATED
            return respond({k: log[k] for k in ("id", "member_id", "updated_at", "result_data")})
        if req.method != "GET":
            blocked.append((req.method, u.path)); return respond({"message": "Unexpected write"}, 403)
        table = u.path.split("/")[-1]
        if table == "user":
            return respond(USER)
        if table == "profiles":
            return respond(PROFILE if single else [PROFILE])
        if table == "member_preferences":
            prefs = {"super_simple_mode": True, "preferred_display_mode": "simple"}
            return respond(prefs if single else [prefs])
        if table == "workout_logs":
            if "completion_status:result_data" in "".join(q.get("select", [])):
                return respond([], headers={"content-range": "*/0"})
            assert q.get("member_id") == ["eq." + ACTOR], q
            if single and not red:
                assert {"id", "member_id", "updated_at", "result_data"} <= set(q["select"][0].split(",")), q
            return respond(log if single else [log], headers={"content-range": "0-0/1"})
        if table == "workout_exercises" and q.get("workout_log_id") == ["eq." + LOG]:
            return respond(exercises)
        return respond({"code": "PGRST116", "message": "No matching row"} if single else [], 406 if single else 200)
    context.route("**/*", handler)
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    def open_log():
        nav = page.get_by_role("navigation", name="Hovudnavigasjon")
        nav.get_by_role("button", name="Resultat", exact=True).click()
        page.get_by_role("button", name="Treningslogg").first.click()
        page.get_by_role("button", name=TITLE, exact=False).first.click()
        result = page.get_by_role("dialog", name="Detaljar om treningsøkt")
        expect(result.get_by_role("button", name="Fleire val for økta")).to_be_enabled()
        return result
    try:
        page.goto(ORIGIN + "/Garasjegym/", wait_until="domcontentloaded")
        dialog = open_log()
        if not red:
            expect(dialog.locator(".workout-detail-header-tag")).to_have_text("Delvis gjennomført")
        expect(dialog).to_contain_text("04:00")
        dialog.get_by_role("button", name="Fleire val for økta").click()
        dialog.get_by_role("button", name="Rett resultat", exact=True).click()
        if red or bad_revision:
            expect(dialog.get_by_role("alert")).to_contain_text("Programmerte delresultat krev eiga resultatkorrigering")
            expect(dialog.get_by_role("heading", name="Rett utført kompleks")).to_have_count(0)
            assert not writes
            assert not blocked and not errors
            print("RED: baseline blocks saved composite correction" if red else f"{bad_revision} refuses correction with no write PASS")
            return
        expect(dialog.get_by_role("heading", name="Rett utført kompleks")).to_be_visible()
        expect(dialog).to_contain_text("02:00 per intervall · 04:00 registrert tid")
        expect(dialog.get_by_role("textbox", name="Reps i øving 1")).to_have_value("")
        dialog.get_by_role("button", name="Legg til øving").click()
        for i, movement in enumerate(MOVES, 1):
            dialog.get_by_role("combobox", name=f"Øving {i}", exact=True).select_option(label=movement)
            reps = dialog.get_by_role("textbox", name=f"Reps i øving {i}", exact=True)
            reps.fill("1")
            reps.press("Escape")
        dialog.get_by_role("button", name="Lagre endringar").click()
        expect(dialog.get_by_role("alert")).to_contain_text("stadfest rekkja")
        assert not writes
        dialog.get_by_role("checkbox", name="Eg stadfestar", exact=False).check()
        if os.getenv("ACTA_SCREEN_PREFIX") and not custom:
            page.screenshot(path=os.environ["ACTA_SCREEN_PREFIX"] + "-redigering.png")
        if stale:
            log["updated_at"] = UPDATED  # Another write after the editor opened.
        dialog.get_by_role("button", name="Lagre endringar").click()
        if stale:
            expect(dialog.get_by_role("alert")).to_contain_text("Resultatet kan ha blitt endra")
            expect(dialog.get_by_role("textbox", name="Reps i øving 3")).to_have_value("1")
            assert log["result_data"] == original
        else:
            expect(dialog.get_by_role("status")).to_contain_text("Utført rekkje er lagra")
            dialog.locator(".acta-part").filter(has_text="DEL A").locator(":scope > summary.acta-summary").click()
            expect(dialog.get_by_text(SEQ, exact=True)).to_be_visible()
            planned=dialog.locator(".acta-part").filter(has_text="DEL A").locator(".acta-prescription")
            planned.get_by_text("Planlagd dosering",exact=True).click()
            expect(planned.get_by_text("Power Clean",exact=True)).to_be_visible()
            page.reload(wait_until="domcontentloaded")
            dialog = open_log()
            dialog.locator(".acta-part").filter(has_text="DEL A").locator(":scope > summary.acta-summary").click()
            expect(dialog.get_by_text(SEQ, exact=True)).to_be_visible()
            expect(dialog).to_contain_text("04:00")
            if os.getenv("ACTA_SCREEN_PREFIX") and not custom:
                page.screenshot(path=os.environ["ACTA_SCREEN_PREFIX"] + "-lagra.png")
            assert len(writes[0]["parts"]) == 1 and writes[0]["parts"][0]["interval_seconds"] == 120
            assert len([s for e in log["result_data"]["exercise_results"] if e["block_id"] == "a" for s in e["sets"]]) == 3
        assert len(writes) == 1 and not blocked and not errors, (writes, blocked, errors)
        print(width, height, "custom" if custom else "separate movements", "stale guard" if stale else "saved & reloaded", "PASS", flush=True)
    except Exception:
        print(page.locator("body").inner_text()[-4500:], writes, blocked, errors, flush=True)
        raise
    finally:
        context.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"args": ["--no-sandbox", "--disable-dev-shm-usage"]}
        if os.getenv("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = pw.chromium.launch(**options)
        if os.getenv("ACTA_RED") == "1":
            run(browser, 390, 844, custom=True, red=True)
        else:
            run(browser, 390, 844, custom=False)
            run(browser, 844, 390, custom=True)
            run(browser, 390, 844, custom=True, stale=True)
            run(browser, 390, 844, custom=True, bad_revision="missing")
            run(browser, 390, 844, custom=True, bad_revision="wrong-owner")
