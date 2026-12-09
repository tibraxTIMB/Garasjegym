"""Local audit: a timed AMRAP stopped early is saved as partial, not completed."""
import os
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:" + os.getenv("ACTA_PORT", "4189")
URL = BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training"
KEY = "garasjegym.workout-draft.v1.demo-member"
WRITES = "gg.audit.frontdienst.writes"


def run(browser, format, duration, elapsed, partial, paused=False, width=390, height=844):
    context = browser.new_context(viewport={"width": width, "height": height}, has_touch=True, locale="nn-NO")
    context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.clock.install()
    page.goto(BASE + "/ui-audit.html", wait_until="domcontentloaded")
    row = dict(key="squat", exercise_name="Air Squat", rowValue="", rowUnit="m", uses_height=False, uses_load=False, sets=[])
    schema = dict(format=format, duration_seconds=duration, items=[dict(exercise_name="Air Squat", reps=6)])
    if format == "Couplet":
        schema["combination_mode"] = "AMRAP"
        schema["items"].append(dict(exercise_name="Push Up", reps=5))
    draft = dict(version=1, memberId="demo-member", mode="active", saveToken="10000000-0000-4000-8000-000000000008", title="Synthetic AMRAP", format=format,
                 sessionPrepared=True, finishOpen=False, items=[row], launchLinkContext=dict(assignmentId=None, programSessionId="fixture-plan"),
                 source=dict(id="fixture-wod", name="Synthetic AMRAP", format=format, timer_settings=dict(workout_schema=schema)))
    page.evaluate("([k,d])=>localStorage.setItem(k,JSON.stringify(d))", [KEY, draft])
    page.goto(URL, wait_until="domcontentloaded")
    stage = page.locator(".gg-live-timer")
    stage.get_by_role("button", name="Start no", exact=True).tap()
    page.clock.fast_forward(8000)
    stage.get_by_role("button", name="RUNDE FULLFØRT", exact=True).tap()
    page.clock.fast_forward((elapsed-8)*1000)
    if paused:
        stage.get_by_role("button", name="Pause", exact=True).tap()
        page.clock.fast_forward(3000)
    stage.get_by_role("button", name="Avslutt", exact=True).tap()
    confirmation = page.get_by_role("dialog", name="Stadfest avslutning")
    if confirmation.is_visible():
        confirmation.get_by_role("button", name="Avslutt · resultat", exact=True).tap()
    result = page.locator(".gg-acta-result")
    expect(result).to_be_visible()
    # A baseline failure here proves that the same interaction produces a false completion.
    snapshot = page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).timerSnapshot", KEY)
    assert snapshot["phase"] == ("AVBROTEN" if partial else "FULLFØRT"), snapshot
    assert bool(snapshot.get("session_ended_early")) == partial, snapshot
    assert snapshot["elapsed"] == elapsed and snapshot["laps"] == [8], snapshot
    if partial:
        expect(result.get_by_text("Avslutta undervegs", exact=False)).to_be_visible()
    page.reload(wait_until="domcontentloaded")
    expect(result).to_be_visible()
    result.get_by_role("button", name="Lagre økt", exact=True).tap()
    page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1", arg=WRITES)
    payload = page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))[0].payload", WRITES)
    data = payload["result_data"]
    assert data["completion_status"] == ("incomplete" if partial else "completed"), data
    assert data["completed"] is (not partial) and data["time_cap_reached"] is False, data
    assert data["elapsed_seconds"] == elapsed and data["split_seconds"] == [8], data
    assert payload["score_rounds"] == 1 and not errors, (payload, errors)
    print(f"{format} {width}×{height}: {elapsed}/{duration}s -> {data['completion_status']}; one round, one save", flush=True)
    context.close()


with sync_playwright() as pw:
    chromium = os.environ.get("CHROMIUM_PATH")
    browser = pw.chromium.launch(**({"executable_path": chromium, "args": ["--no-sandbox", "--disable-dev-shm-usage"]} if chromium else {}))
    run(browser, "AMRAP", 480, 16, True)
    run(browser, "AMRAP", 480, 16, True, paused=True, width=844, height=390)
    run(browser, "Couplet", 480, 16, True)
    run(browser, "AMRAP", 20, 20, False)
    browser.close()
