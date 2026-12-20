"""Run directly against an isolated local Wrangler instance, never production."""
import os
from playwright.sync_api import expect, sync_playwright
from player_context import guest_context
from play_battle import land_fish

URL = "http://127.0.0.1:8787/"


def lobby(browser, width, errors):
    ctx = guest_context(browser, URL, viewport={"width": width, "height": 760})
    page = ctx.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(URL)
    page.click("#islandButton")
    page.click("#crewRoom")
    return page


def run(browser):
    errors = []
    a = lobby(browser, 375, errors)
    b = lobby(browser, 860, errors)
    a.click("#createRoom")
    expect(a.locator("#startMatch")).to_be_disabled()
    code = a.evaluate("sessionStorage.getItem('club.lastRoom')")
    b.fill("#joinRoom input", code)
    b.click("#joinRoom button")
    a.click("#startMatch")
    expect(b.locator("#roomPanel progress")).to_have_attribute("value", "240")
    b.click('[data-emoji="🐟"]')
    expect(a.locator("#roomPanel .island-note")).to_contain_text("🐟")
    a.click("#teamPull")
    b.click("#teamPull")
    for page in [a, b]:
        expect(page.locator("#roomPanel progress")).to_have_attribute("value", "220")
    a.click("#playRoom")
    expect(a.locator(".peer")).to_have_count(2)
    a.click("#actionButton")
    expect(b.locator("#roomPanel article").first).to_contain_text("เย่อปลา")
    land_fish(a)
    expect(b.locator("#roomPanel article").first).to_contain_text("1 ตัว")
    hp = int(b.locator("#roomPanel progress").get_attribute("value"))
    assert 180 <= hp <= 210
    b.reload()
    b.click("#islandButton")
    b.click("#crewRoom")
    b.click("#joinRoom button")
    expect(b.locator("#roomPanel progress")).to_have_attribute("value", str(hp))
    assert not errors, errors
    if os.getenv("FULL_MATCH"):
        a.click("#roomHud")
        a.click("#roomReward", timeout=310000)
        expect(a.locator("#roomPanel .island-note")).to_contain_text("ได้รับ")
        a.click("#roomReward")
        expect(a.locator("#roomPanel .island-note")).to_contain_text("รับรอบนี้แล้ว")
    print("PASS private WebSockets, synchronized tugs, live emotes, verified catch and reconnect")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"))
        try:
            run(chromium)
        finally:
            chromium.close()
