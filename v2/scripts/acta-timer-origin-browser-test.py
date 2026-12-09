"""Read-only browser checks for resumed timer provenance (isolated help:demo)."""
import os
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:" + str(int(os.environ.get("ACTA_PORT", "4188")))
URL = BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training"
DRAFT = "garasjegym.workout-draft.v1.demo-member"
MOVE = dict(exercise_name="Air Squat", reps=5)
SOURCE = dict(id="fixture-wod", name="Øvingsmal", format="For Time",
              timer_settings=dict(workout_schema=dict(format="For Time", items=[MOVE])))
COMPOSITE = dict(id="fixture-composite", name="Syntetisk fleirdelsøkt", format="Samansett økt",
                 timer_settings=dict(workout_schema=dict(format="Samansett økt", items=[MOVE], wod_engine=dict(blocks=[
                     dict(id="a", title="Del ein", format="For Time", items=[MOVE]),
                     dict(id="b", title="Del to", format="For Time", items=[MOVE])
                 ]))))


def check(browser, label, links, source=SOURCE, group=None):
    context = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, locale="nn-NO")
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE + "/") else route.abort())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    seed = dict(version=1, memberId="demo-member", mode="active", saveToken="10000000-0000-4000-8000-000000000004",
                title=source["name"] if source else "Fri trening", format=source["format"] if source else "Fri trening",
                items=[dict(key="squat", **MOVE, uses_height=False, uses_load=False, sets=[], rowValue="")],
                source=source, classSessionId=group, launchLinkContext=links,
                sessionPrepared=True, finishOpen=False)
    page.goto(BASE + "/ui-audit.html", wait_until="domcontentloaded")
    page.evaluate("([k,d])=>localStorage.setItem(k,JSON.stringify(d))", [DRAFT, seed])
    page.goto(URL, wait_until="domcontentloaded")
    # A hydrated draft deliberately has no navigation-only launch props.
    expect(page.locator(".gg-live-timer__origin")).to_have_text(label, timeout=4500)
    expect(page.get_by_role("button", name="Start no", exact=True)).to_be_visible()
    page.reload(wait_until="domcontentloaded")
    expect(page.locator(".gg-live-timer__origin")).to_have_text(label, timeout=4500)
    assert page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).launchLinkContext", DRAFT) == links
    assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
    assert not errors, errors
    context.close()
    print(f"{label}: resumed and reloaded, no write", flush=True)


with sync_playwright() as pw:
    custom = os.environ.get("CHROMIUM_PATH")
    browser = pw.chromium.launch(**({"executable_path": custom, "args": ["--no-sandbox", "--disable-dev-shm-usage"]} if custom else {}))
    no_pt = dict(assignmentId=None, programSessionId=None)
    check(browser, "TILDELT FRÅ PT", {**no_pt, "assignmentId": "fixture-assigned"})
    check(browser, "FRÅ TRENINGSPLANEN", {**no_pt, "programSessionId": "fixture-plan"}, source=None)
    check(browser, "PT-TIME", {**no_pt, "ptAppointmentId": "fixture-appointment"}, source=COMPOSITE)
    check(browser, "EIGEN WOD", no_pt)
    check(browser, "EIGA ØKT", no_pt, source=None)
    check(browser, "GRUPPETIME", no_pt, group="fixture-group")
    browser.close()
