"""Real built index and app entry, with no database or external network."""
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4187"
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width,height in [(360,800),(844,390),(768,1024)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},service_workers="block")
        external=[]
        def route_request(route):
            if route.request.url.startswith(BASE+"/"): route.continue_()
            else:
                external.append(route.request.url)
                route.abort()
        ctx.route("**/*",route_request)
        page=ctx.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
        expect(page.locator("html")).to_have_attribute("data-gg-ui","leonardo-c",timeout=15000)
        expect(page.locator("#root > ion-app")).to_be_visible()
        expect(page.locator("#gg-startup")).to_have_count(0,timeout=15000)
        expect(page.get_by_text("Supabase er ikkje konfigurert.",exact=False)).to_be_visible()
        assert not page.locator("#root").get_attribute("inert")
        assert not errors, errors
        assert not external, external
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
        ctx.close()
    browser.close()
print("Production-shaped VOLT entry, splash, responsive boot and network isolation passed.")
