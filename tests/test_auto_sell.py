"""Regression tests for scene geometry, touch focus and rarity auto-sales."""
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class CanvasAndAutoSale(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(QuietFiles, directory=str(ROOT))
        )
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.pw = sync_playwright().start()
        browser = os.getenv("BROWSER_ENGINE", "chromium")
        binary = os.getenv("CHROMIUM_EXECUTABLE") if browser == "chromium" else None
        cls.browser = getattr(cls.pw, browser).launch(executable_path=binary)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = self.browser.new_context()
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(self.url + "index.html")
        expect(self.page.locator("#actionButton")).to_be_enabled()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def saved(self):
        return self.page.evaluate("JSON.parse(localStorage.getItem('gameData'))")

    def layout(self):
        return self.page.evaluate("""() => {
          const rect = id => {
            const r = document.querySelector(id).getBoundingClientRect();
            return {x:r.x, y:r.y, width:r.width, height:r.height};
          };
          return {scene:rect('#scene'), rod:rect('#rod'), console:rect('.play-console')};
        }""")

    def assert_static_layout(self, before):
        after = self.layout()
        for key in ("scene", "rod", "console"):
            for dim in ("x", "y", "width", "height"):
                self.assertAlmostEqual(
                    before[key][dim], after[key][dim], delta=1.1,
                    msg=f"{key}.{dim} moved between fishing phases"
                )

    def test_minigame_and_retry_do_not_resize_scene_or_rod(self):
        for width, height in [(1474, 850), (820, 680), (390, 720), (320, 568)]:
            with self.subTest(viewport=(width, height)):
                # Each viewport is an independent fresh session. A crashed
                # WebKit page cannot cause a false follow-on failure in the
                # next viewport, and large decoded scene resources are freed.
                self.context.close()
                self.context = self.browser.new_context(viewport={"width": width, "height": height})
                self.page = self.context.new_page()
                self.page.on("pageerror", lambda error: self.errors.append(str(error)))
                self.page.goto(self.url + "index.html")
                expect(self.page.locator("#actionButton")).to_be_enabled()
                original = self.layout()
                self.page.locator("#actionButton").click()
                expect(self.page.locator("#scene")).to_have_attribute(
                    "data-state", "reeling", timeout=15000
                )
                self.assert_static_layout(original)
                # Deliberately miss the needle to display the retry control.
                # The retry button shares the permanent meter slot.
                self.page.evaluate("""() => new Promise((resolve, reject) => {
                  const deadline = performance.now() + 8000;
                  const tryMiss = () => {
                    const phase = document.querySelector('#scene').dataset.state;
                    if (phase === 'escaped') return resolve();
                    if (phase === 'caught' || performance.now() > deadline)
                      return reject(Error('failed to miss: ' + phase));
                    const needle = parseFloat(document.querySelector('#needle').style.left);
                    const zone = document.querySelector('#zone');
                    const begin = parseFloat(zone.style.left);
                    const end = begin + parseFloat(zone.style.width);
                    // reel() accepts a tolerance of 0.8% on either side;
                    // a >=3% gap avoids rAF timing differences in Firefox.
                    if (needle < begin - 3 || needle > end + 3) {
                      document.querySelector('#actionButton').click();
                    }
                    requestAnimationFrame(tryMiss);
                  };
                  tryMiss();
                })""")
                expect(self.page.locator("#scene")).to_have_attribute("data-state", "escaped")
                expect(self.page.locator("#retryButton")).to_be_visible()
                self.assert_static_layout(original)
                self.assertEqual(self.page.evaluate("window.scrollY"), 0)

    def test_auto_sell_is_opt_in_threshold_inclusive_and_nonretroactive(self):
        # First catch happens with old-save defaults: no auto sell.
        self.page.evaluate("""async () => {
          const { changeSave, recordCatch } = await import('./js/save.js');
          await changeSave(s => recordCatch(s, {
            name:'old common',rarity:'common',location:'river',weight:4,status:'ธรรมดา'
          }));
        }""")
        self.assertEqual(len(self.saved()["inventory"]), 1)
        self.assertFalse(self.saved()["autoSell"]["enabled"])

        self.page.locator('nav a[href="#storage"]').click()
        expect(self.page.locator("#autoSellButton")).to_be_visible()
        expect(self.page.locator("#autoSellButton")).to_contain_text("ปิด")
        self.page.locator("#autoSellButton").click()
        expect(self.page.locator("#autoSellEnabled")).not_to_be_checked()
        self.page.locator('[data-auto-sell-tier="rare"]').click()
        self.page.locator("#autoSellEnabled").check()
        self.page.locator("#autoSellCancel").click()
        self.assertFalse(self.saved()["autoSell"]["enabled"])
        self.page.locator("#autoSellButton").click()
        self.page.locator("#autoSellEnabled").check()
        self.page.locator('[data-auto-sell-tier="rare"]').click()
        expect(self.page.locator('[data-auto-sell-tier="rare"]')).to_have_attribute("aria-pressed","true")
        self.page.locator("#autoSellSave").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        state = self.saved()
        self.assertEqual(state["autoSell"], {"enabled": True, "maxRarity": "rare"})
        self.assertEqual(len(state["inventory"]), 1)  # No retroactive liquidation.
        expect(self.page.locator("#autoSellButton")).to_contain_text("หายาก")

        # The real catch transaction must sell common+rare, keep epic, and
        # preserve total catches, XP, museum and recent catches.
        outcome = self.page.evaluate("""async () => {
          const { changeSave, recordCatch, priceOf } = await import('./js/save.js');
          const fish = [
            {name:'auto common',rarity:'common',location:'sea',weight:12,status:'ธรรมดา'},
            {name:'auto rare',rarity:'rare',location:'sea',weight:25,status:'ธรรมดา'},
            {name:'kept epic',rarity:'epic',location:'sea',weight:33,status:'ธรรมดา'}
          ];
          const expected = priceOf(fish[0]) + priceOf(fish[1]);
          await changeSave(s => { for (const f of fish) recordCatch(s,f); });
          return { expected };
        }""")
        next_state = self.saved()
        self.assertEqual(next_state["autoSell"]["maxRarity"], "rare")
        self.assertEqual(next_state["totalCasts"]["value"], 4)
        self.assertEqual(len(next_state["inventory"]), 2)
        self.assertEqual(
            set(f["name"] for f in next_state["inventory"]),
            {"old common", "kept epic"}
        )
        self.assertAlmostEqual(next_state["money"] - state["money"], outcome["expected"], delta=0.02)
        for name in ("old common", "auto common", "auto rare", "kept epic"):
            self.assertEqual(next_state["museum"][name]["count"], 1)
        # XP rolls over at each new level, so compare lifetime earned XP.
        def lifetime_xp(saved):
            spent = sum(50 * level * (level + 1) for level in range(1, saved["currentLevel"]))
            return spent + saved["currentXP"]
        self.assertGreater(lifetime_xp(next_state), lifetime_xp(state))
        self.assertEqual(len(next_state["recentCatches"]), 3)

        self.page.reload()
        expect(self.page.locator("#autoSellButton")).to_contain_text("หายาก")
        self.page.locator("#autoSellButton").click()
        self.page.locator("#autoSellEnabled").uncheck()
        self.page.locator("#autoSellSave").click()
        # The save is serialized asynchronously with navigator.locks; wait
        # for the modal to close after the transaction actually commits.
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.assertFalse(self.saved()["autoSell"]["enabled"])

    def test_tap_focus_has_no_orange_outline_and_keyboard_remains_visible(self):
        self.page.locator("#guideButton").click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        for locator in [
            self.page.locator("#guideRarity + .club-select-trigger"),
            self.page.locator("#dialogClose")
        ]:
            locator.click()
            outline = locator.evaluate("(el) => getComputedStyle(el).outlineColor")
            self.assertNotIn("187, 104, 56", outline)
            self.assertNotIn("189, 101, 45", outline)
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator("#teasers [data-species]").first.click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        expect(self.page.locator("#dialogTitle")).not_to_be_empty()
        self.assertNotIn(
            "187, 104, 56",
            self.page.locator("#dialogClose").evaluate("(el) => getComputedStyle(el).outlineColor")
        )
        self.page.locator("#dialogClose").click()
        self.page.keyboard.press("Tab")
        self.assertEqual(
            self.page.evaluate("document.documentElement.dataset.inputMethod"), "keyboard"
        )


if __name__ == "__main__":
    unittest.main()
