"""Local audit: AMRAP targets are visible, but entering kg is not entering reps."""
import os
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:" + os.getenv("ACTA_PORT", "4189")
URL = BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=acta"
WRITES = "gg.audit.frontdienst.writes"


def run(browser, accept_plan):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, locale="nn-NO")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
    page = ctx.new_page()
    page.clock.install()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(URL, wait_until="domcontentloaded")
    page.get_by_role("button", name="Opne treningstimer", exact=True).tap()
    timer = page.locator(".gg-live-timer")
    expect(timer.get_by_text("10 reps", exact=False).first).to_be_visible()
    timer.get_by_role("button", name="Start no", exact=True).tap()
    page.clock.fast_forward(16000)
    timer.get_by_role("button", name="Avslutt", exact=True).tap()
    page.get_by_role("dialog", name="Stadfest avslutning").get_by_role("button", name="Avslutt · resultat", exact=True).tap()
    dialog = page.locator(".gg-acta-result")
    expect(dialog).to_be_visible()
    dialog.locator('[data-result-field="scoreRounds"]').fill("1")
    dialog.get_by_label("Kettlebell Swing arbeidsvekt kg", exact=True).fill("17")

    def close_keys():
        keys = page.get_by_role("complementary", name="Garasjegym taltastatur")
        if keys.is_visible():
            keys.get_by_role("button", name="Lukk taltastatur").tap()

    close_keys()
    if accept_plan:
        dialog.get_by_text("Detaljregistrering (valfritt)", exact=True).tap()
        dialog.get_by_role("button", name="Kettlebell Swing", exact=True).tap()
        expect(dialog.get_by_label("Sett 1 repetisjonar", exact=True)).to_have_value("")
        dialog.get_by_role("button", name="Utførte 10 planlagde reps", exact=True).tap()
        dialog.get_by_role("button", name="Ferdig", exact=False).tap()
    confirm = dialog.locator('[data-result-field="confirmEmom"]')
    if confirm.is_visible():
        confirm.check()
    dialog.get_by_role("button", name="Lagre økt", exact=True).tap()
    page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1", arg=WRITES)
    payload = page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))[0].payload", WRITES)
    for fixture in [payload["exercises"], payload["result_data"]["exercise_results"]]:
        sets = next(row["sets"] for row in fixture if row["exercise_name"] == "Kettlebell Swing")
        assert sets[0]["load_kg"] == 17 and sets[0]["reps"] == (10 if accept_plan else None), sets
    assert payload["score_rounds"] == 1 and payload["result_data"]["completion_status"] == "incomplete", payload
    assert not errors, errors
    print(f"Explicit reps confirmation={accept_plan}: reported kg retained, reps correct in both result views", flush=True)
    ctx.close()


with sync_playwright() as pw:
    chromium = os.environ.get("CHROMIUM_PATH")
    browser = pw.chromium.launch(**({"executable_path": chromium, "args": ["--no-sandbox", "--disable-dev-shm-usage"]} if chromium else {}))
    run(browser, False)
    run(browser, True)
    browser.close()
