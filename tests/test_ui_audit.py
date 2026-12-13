"""Whole-game UI verification: real scene assets, Retina rod, custom filter state."""
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from player_context import guest_context

ROOT = Path(__file__).resolve().parents[1]

class QuietFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

class GameVisualQuality(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0),
            partial(QuietFiles, directory=str(ROOT)))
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
        self.context = guest_context(self.browser, self.url, device_scale_factor=2)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url + "index.html")
        expect(self.page.locator("#actionButton")).to_be_enabled()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def scene_geometry(self):
        return self.page.evaluate("""() => {
          const scene = document.querySelector('#scene');
          const canvas = document.querySelector('#rod');
          const box = scene.getBoundingClientRect();
          const r = canvas.getBoundingClientRect();
          return {scene:[box.x,box.y,box.width,box.height],
            rod:[r.x,r.y,r.width,r.height]};
        }""")

    def assert_geometry_equal(self, a, b):
        for key in ("scene", "rod"):
            for before, after in zip(a[key], b[key]):
                self.assertAlmostEqual(before, after, delta=1.1)

    def test_buff_countdown_preserves_nodes_geometry_and_matches_other_tab(self):
        # The app uses Date.now rather than subtracting ticks, including wakeup.
        self.page.set_viewport_size({"width":390,"height":720})
        self.page.evaluate("""() => {
          window.buffNow = Date.UTC(2026,0,2,0,0,3);
          Date.now = () => window.buffNow;
          document.dispatchEvent(new Event('visibilitychange'));
          const button = document.querySelector('#buffButton');
          window.savedBuffNodes = [...button.children];
          window.buffRebuilds = 0;
          new MutationObserver(records => {
            window.buffRebuilds += records.length;
          }).observe(button, {childList:true});
        }""")
        expect(self.page.locator("#buffTime")).to_have_text("14:57")
        original = self.scene_geometry()
        state = self.page.locator("#buffButton").get_attribute("data-level")
        other = self.context.new_page()
        try:
            other.add_init_script("Date.now = () => Date.UTC(2026,0,2,0,0,3)")
            other.goto(self.url + "index.html")
            expect(other.locator("#buffTime")).to_have_text("14:57")
            expect(other.locator("#buffButton")).to_have_attribute("data-level",state)
            self.assertEqual(other.locator("#buffName").text_content(),
                             self.page.locator("#buffName").text_content())
            other.reload()
            expect(other.locator("#buffButton")).to_have_attribute("data-level",state)
        finally:
            other.close()
        self.page.evaluate("window.buffNow += 3000")
        expect(self.page.locator("#buffTime")).to_have_text("14:54")
        self.assertTrue(self.page.evaluate("""() => {
          const button = document.querySelector('#buffButton');
          return window.buffRebuilds === 0 && window.savedBuffNodes.every((node,i) => node === button.children[i]);
        }"""))
        self.assert_geometry_equal(original, self.scene_geometry())
        self.page.evaluate("""() => {
          window.buffNow = Date.UTC(2026,0,2,0,15,0);
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        expect(self.page.locator("#buffButton")).to_have_attribute("data-level","0")
        expect(self.page.locator("#buffTime")).to_have_text("15:00")
        self.assert_geometry_equal(original, self.scene_geometry())

    def test_fitting_odds_and_bait_cap_copy(self):
        self.page.set_viewport_size({"width":820,"height":680})
        self.page.locator("#dockOdds").click()
        expect(self.page.locator("#fitOdds tbody tr")).to_have_count(7)
        actual = self.page.evaluate("""async () => {
          const { fishingPool, displayOdds } = await import('./js/locations.js');
          const { rods, lures } = await import('./js/equipment.js');
          return displayOdds(fishingPool('river', rods[0], lures[0], null))
            .map(row => row.possible && Number(row.percent) !== 0 ? row.percent+'%' : '0%');
        }""")
        displayed = self.page.locator("#fitOdds tbody tr td:first-of-type").all_text_contents()
        self.assertEqual(actual, displayed)
        self.page.evaluate("""() => {
          const select=document.querySelector('#fitBuff');
          select.value='3';
          select.dispatchEvent(new Event('change',{bubbles:true}));
        }""")
        expect(self.page.locator("#fitOdds thead")).to_contain_text("จำลอง Lv.3")
        expect(self.page.locator("#fitOdds tbody tr").first.locator("td").last).to_have_text("0%")
        self.page.locator("#dialogClose").click()
        self.page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          await changeSave(s => {s.currentLevel=12;s.tackle.bait=44;});
        }""")
        self.page.locator('#dockBaitLink').click()
        expect(self.page.locator("#shopBait")).to_have_text("44/32")
        expect(self.page.locator("#baitClock")).to_have_text("ฟื้นครบแล้ว")
        self.assertEqual(self.page.locator("#shopLimit").count(),0)
        self.assertNotIn("สะสมเกินเพดาน", self.page.locator(".bait-book").inner_text())
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.gameData).tackle.bait"),44)
        # The ratio and meter must follow level-ups and actual stock, including
        # purchases larger than the free refill limit.
        self.page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          await changeSave(s => {s.currentLevel=30;});
        }""")
        expect(self.page.locator("#shopBait")).to_have_text("44/68")
        self.assertEqual(self.page.locator("#baitMeter").evaluate("el => el.value"),44)
        self.assertEqual(self.page.locator("#baitMeter").evaluate("el => el.max"),68)
        self.page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          await changeSave(s => {s.tackle.bait=10044;});
        }""")
        expect(self.page.locator("#shopBait")).to_have_text("10,044/68")
        expect(self.page.locator("#baitClock")).to_have_text("ฟื้นครบแล้ว")
        for width, height in [(320,568),(390,720),(820,680),(320,480)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({"width":width,"height":height})
                expect(self.page.locator("#shopBait")).to_be_visible()
                self.assertTrue(self.page.locator(".bait-book").evaluate("""el => {
                  const box = el.getBoundingClientRect();
                  const range = document.createRange();
                  range.selectNodeContents(el.querySelector('#shopBait'));
                  return Array.from(range.getClientRects()).every(r =>
                    r.left >= box.left - 1 && r.right <= box.right + 1 &&
                    r.top >= box.top - 1 && r.bottom <= box.bottom + 1);
                }"""))

    def test_hidpi_rod_preserves_scene_geometry_and_touch_coordinates(self):
        for w, h in [(390, 720), (820, 680), (1180, 800)]:
            with self.subTest(viewport=(w,h)):
                self.page.set_viewport_size({"width":w, "height":h})
                self.page.wait_for_function("""() => {
                  const c = document.querySelector('#rod');
                  const expected = Math.max(600,
                    Math.min(2400, Math.round(c.clientWidth * 2)));
                  return c.clientWidth > 0 && c.clientHeight > 0 && c.width === expected;
                }""")
                hi = self.page.evaluate("""() => {
                  const c = document.querySelector('#rod');
                  return {cssWidth:c.clientWidth,cssHeight:c.clientHeight,
                    width:c.width,height:c.height,dpr:devicePixelRatio};
                }""")
                self.assertEqual(hi["dpr"], 2)
                self.assertGreaterEqual(hi["width"], 600)
                self.assertAlmostEqual(
                    hi["width"]/hi["height"],
                    hi["cssWidth"]/hi["cssHeight"], delta=0.02)
                original = self.scene_geometry()
                self.page.locator("#guideButton").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
                self.assert_geometry_equal(original, self.scene_geometry())
                self.page.locator("#dialogClose").click()
                expect(self.page.locator("#clubDialog")).not_to_be_visible()
                self.assert_geometry_equal(original, self.scene_geometry())

    def test_scene_error_uses_last_real_art_and_switch_after_preload(self):
        self.page.evaluate("localStorage.setItem('lastLocation','mooncrater')")
        self.page.route("**/assets/scenes/mooncrater.webp", lambda route: route.abort())
        self.page.reload()
        expect(self.page.locator("#actionButton")).to_be_enabled()
        expect(self.page.locator("#waterName")).to_have_text("ลำธาร")
        self.assertTrue(self.page.locator("#sceneImage").evaluate(
            "(img) => img.complete && img.naturalWidth > 0 && img.src.includes('river.webp')"))
        self.page.unroute("**/assets/scenes/mooncrater.webp")
        original = self.scene_geometry()
        self.page.locator("#locationButton").click()
        self.page.locator('[data-water="sea"]').click()
        expect(self.page.locator("#waterName")).to_have_text("ทะเล")
        self.assertTrue(self.page.locator("#sceneImage").evaluate(
            "(img) => img.complete && img.naturalWidth > 0 && img.src.includes('sea.webp')"))
        self.assert_geometry_equal(original, self.scene_geometry())

    def test_clearing_a_filter_updates_the_custom_css_control(self):
        self.page.locator('nav a[href="#museum"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "museum")
        self.page.locator("#rarityFilter").select_option("cosmic")
        expect(self.page.locator("#rarityFilter + .club-select-trigger")).to_contain_text("จักรวาล")
        self.page.locator("#search").fill("___NO-FISH-HAS-THIS-NAME___")
        expect(self.page.locator("#clearFilters")).to_be_visible()
        self.page.locator("#clearFilters").click()
        expect(self.page.locator("#rarityFilter")).to_have_value("all")
        expect(self.page.locator("#rarityFilter + .club-select-trigger")).to_contain_text("ทุกระดับ")
        self.page.locator('nav a[href="#game"]').click()
        self.page.locator("#guideButton").click()
        self.page.locator("#guideRarity").select_option("rare")
        expect(self.page.locator("#guideRarity + .club-select-trigger")).to_contain_text("หายาก")
        self.page.locator("#bookGrid [data-species]").first.click()
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#guideRarity + .club-select-trigger")).to_contain_text("หายาก")
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.page.locator("#dialogClose").click()

    def test_focus_colors_match_theme_for_pointer_and_keyboard(self):
        self.page.locator("#guideButton").click()
        self.page.locator("#dialogClose").click()
        self.assertEqual(self.page.evaluate(
            "document.documentElement.dataset.inputMethod"), "pointer")
        self.page.keyboard.press("Tab")
        self.assertEqual(self.page.evaluate(
            "document.documentElement.dataset.inputMethod"), "keyboard")
        color = self.page.evaluate("""() => {
          const el = document.activeElement;
          return getComputedStyle(el).outlineColor;
        }""")
        self.assertNotIn("187, 104, 56", color)
        self.assertNotIn("189, 101, 45", color)

if __name__ == "__main__":
    unittest.main()
