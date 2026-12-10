import csv
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
# Portraits, rotated phones, folding/tablet widths, CSS boundaries, laptops and large desktops.
VIEWPORTS = [
    (280, 653), (320, 480), (320, 568), (360, 640), (375, 667), (390, 844),
    (412, 915), (430, 932), (568, 320), (640, 360), (667, 375), (740, 360),
    (812, 375), (844, 390), (932, 430), (509, 510), (510, 510), (600, 960),
    (760, 679), (761, 680), (768, 1024), (820, 1180), (1024, 768), (1280, 720),
    (1366, 768), (1440, 900), (1920, 1080), (2560, 1440), (3440, 1440), (3840, 2160),
]
COMMON = ("#clubHeader nav a", "#profileButton", "#audioButton")
CONTROLS = {
    "index.html": ("#actionButton", ".outfit-link", "#dockBaitLink", "#helpButton", "#locationButton", "#guideButton", "#questButton", "#recentButton"),
    "shop.html": ("#tryLoadout", ".shop-tabs button", ".shop-action", ".item-display", "#shopPager button"),
    "storage.html": ("#search", "#rarityFilter + .club-select-trigger", "#sellBatch", ".page-controls button", ".specimen", ".sell-btn"),
    "museum.html": ("#search", "#rarityFilter + .club-select-trigger", "#sort + .club-select-trigger", ".page-controls button", ".specimen"),
    "tournament.html": ("#challengeTab", "#standingTab", ".page-controls button", ".challenge-card"),
}


class QuietFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class ScreenLayouts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietFiles, directory=str(ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.pw = sync_playwright().start()
        engine = os.getenv("BROWSER_ENGINE", "chromium")
        binary = os.getenv("CHROMIUM_EXECUTABLE") if engine == "chromium" else None
        cls.browser = getattr(cls.pw, engine).launch(executable_path=binary)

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
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url + "storage.html")
        expect(self.page.locator("#collectionPager output")).to_be_visible()
        self.page.evaluate("""async () => {
          const {speciesByName} = await import('./js/locations.js');
          const fish = [...speciesByName.values()].slice(0,89).map((f,i) => ({
            name:f.name, rarity:f.rarity, location:f.location, weight:i+1, id:'test-'+i, status:'ธรรมดา'
          }));
          localStorage.setItem('gameData',JSON.stringify({money:1234567.89,inventory:fish,totalCasts:89,
            museum:Object.fromEntries(fish.map(f => [f.name,{count:1,heaviest:f.weight}]))}));
          localStorage.setItem('lastLocation','mooncrater');
        }""")

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def resize(self, width, height):
        self.page.set_viewport_size({"width": width, "height": height})
        self.page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

    def assert_fits(self, selectors):
        # Bounds and hit tests catch layouts that hide overflow while clipping a usable control.
        issues = self.page.evaluate("""selectors => {
          const root = document.scrollingElement, issues = [];
          if (root.scrollWidth > innerWidth + 1 || root.scrollHeight > innerHeight + 1)
            issues.push('document '+root.scrollWidth+'x'+root.scrollHeight);
          for (const sel of selectors) {
            // Inactive SPA screens are retained but hidden to preserve live game state.
            const elements = [...document.querySelectorAll(sel)].filter(el => !el.closest("main[hidden]"));
            if (!elements.length) issues.push('missing '+sel);
            for (const el of elements) {
              const r = el.getBoundingClientRect();
              if (r.width < 2 || r.height < 2 || r.top < -1 || r.left < -1 ||
                  r.bottom > innerHeight + 1 || r.right > innerWidth + 1) {
                issues.push(sel+' outside '+[r.x,r.y,r.width,r.height].map(Math.round));
                break;
              }
              const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              if (!el.contains(hit) && !el.disabled) { issues.push(sel+' covered by '+hit?.tagName); break; }
            }
          }
          scrollTo(innerWidth,innerHeight);
          if (scrollX > 1 || scrollY > 1) issues.push('window scrolled');
          return issues;
        }""", selectors)
        self.assertEqual(issues, [])

    def test_five_screens_fit_without_document_scroll(self):
        for route, selectors in CONTROLS.items():
            self.page.goto(self.url + route)
            expect(self.page.locator(selectors[0]).first).to_be_visible()
            self.page.evaluate("document.fonts.ready")
            for width, height in VIEWPORTS:
                with self.subTest(route=route, viewport=(width, height)):
                    self.resize(width, height)
                    self.assert_fits(COMMON + selectors)

    def test_shop_pages_show_every_illustrated_product(self):
        self.resize(390, 720)
        self.page.goto(self.url + "shop.html")
        for kind, count in [("rod", 12), ("lure", 13), ("bait", 4)]:
            self.page.locator(f'[data-kind="{kind}"]').click()
            seen = []
            while True:
                cards = self.page.locator("#shopGrid [data-product]")
                expect(cards.first).to_be_visible()
                seen.extend(cards.evaluate_all("(els) => els.map(e => e.dataset.product)"))
                images = cards.locator("img:not(.coin)")
                self.assertTrue(images.evaluate_all(
                    "(els) => Promise.all(els.map(i => i.decode())).then(() => els.every(i => i.naturalWidth > 0))"
                ))
                nxt = self.page.locator("#shopPager [data-next]")
                if nxt.is_disabled():
                    break
                nxt.click()
            self.assertEqual(len(seen), count)
            self.assertEqual(len(set(seen)), count)
        self.resize(568, 320)
        self.assert_fits(COMMON + CONTROLS["shop.html"])

    def test_reeling_after_rotation_keeps_controls_reachable(self):
        self.page.goto(self.url)
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        for width, height in [(320,480),(667,375),(280,653),(844,390),(1024,768)]:
            with self.subTest(viewport=(width,height)):
                self.resize(width,height)
                self.assert_fits(COMMON + ("#actionButton", "#meter", "#phaseTitle", "#guideButton"))

    def test_ipad_safari_scroll_is_locked_during_game_and_location_dialog(self):
        # Safari's collapsing address/tab bars may make 100dvh differ from the
        # visible viewport. A fixed root and visualViewport sizing must prevent
        # scroll/bounce without hiding the game or its paginated location modal.
        for width, height in [(1474, 850), (1180, 690), (1024, 650), (820, 680), (390, 720)]:
            with self.subTest(viewport=(width, height)):
                self.resize(width, height)
                self.page.goto(self.url + "index.html")
                expect(self.page.locator("#actionButton")).to_be_enabled()
                self.assert_fits(COMMON + ("#actionButton", "#locationButton", "#guideButton"))
                self.page.locator("#locationButton").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
                expect(self.page.locator("#bookPager [data-page]")).to_be_visible()
                # The main document must never scroll, even if the user swipes
                # or an open modal gets wheel input.
                self.page.mouse.move(width / 2, height / 2)
                self.page.mouse.wheel(0, 900)
                self.page.evaluate("window.scrollTo(0, 10000)")
                self.page.wait_for_timeout(50)
                metrics = self.page.evaluate("""() => {
                  const body = document.body.getBoundingClientRect();
                  const main = document.querySelector('main').getBoundingClientRect();
                  const dialog = document.querySelector('#clubDialog').getBoundingClientRect();
                  const view = window.visualViewport?.scale === 1
                    ? window.visualViewport.height : window.innerHeight;
                  const bodyStyle = getComputedStyle(document.body);
                  return {
                    x: window.scrollX, y: window.scrollY,
                    bodyTop: body.top, bodyHeight: body.height, mainBottom: main.bottom,
                    dialogTop: dialog.top, dialogBottom: dialog.bottom,
                    height: view, position: bodyStyle.position,
                    rootOverflow: getComputedStyle(document.documentElement).overflowY
                  };
                }""")
                self.assertEqual(metrics["position"], "fixed")
                self.assertEqual(metrics["rootOverflow"], "hidden")
                self.assertEqual((metrics["x"], metrics["y"]), (0, 0))
                self.assertAlmostEqual(metrics["bodyTop"], 0, delta=2)
                self.assertLessEqual(metrics["bodyHeight"], metrics["height"] + 2)
                self.assertLessEqual(metrics["mainBottom"], metrics["height"] + 2)
                self.assertGreaterEqual(metrics["dialogTop"], -1)
                self.assertLessEqual(metrics["dialogBottom"], metrics["height"] + 2)
                self.page.locator("#dialogClose").click()
                expect(self.page.locator("#clubDialog")).not_to_be_visible()
                self.page.evaluate("window.scrollTo(0, 10000)")
                self.assertEqual(self.page.evaluate("window.scrollY"), 0)

    def test_location_picker_uses_only_separate_image_and_name(self):
        # Names belong on an opaque strip BELOW the artwork: no habitat,
        # fish count or text drawn over the destination image.
        for width, height in [(1474, 850), (820, 680), (390, 720), (320, 568)]:
            with self.subTest(viewport=(width, height)):
                self.resize(width, height)
                self.page.goto(self.url + "index.html")
                expect(self.page.locator("#locationButton")).to_be_enabled()
                self.page.locator("#locationButton").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
                # The picker intentionally opens on the saved location's page.
                # This fixture starts at mooncrater, so scan from page one.
                while not self.page.locator("#bookPager [data-prev]").is_disabled():
                    self.page.locator("#bookPager [data-prev]").click()
                discovered = []
                while True:
                    cards = self.page.locator("#bookGrid .water-choice")
                    expect(cards.first).to_be_visible()
                    issues = cards.evaluate_all("""cards => cards.flatMap(card => {
                      const name = card.querySelector('.water-name');
                      const thumb = card.querySelector('.water-thumb');
                      const image = thumb?.querySelector('img');
                      if (!name || !thumb || !image) return ['missing image/name'];
                      const im = thumb.getBoundingClientRect();
                      const nr = name.getBoundingClientRect();
                      const cr = card.getBoundingClientRect();
                      const problems = [];
                      if (nr.top < im.bottom - 1) problems.push('name overlays image ' + card.dataset.water);
                      if (nr.bottom > cr.bottom + 1) problems.push('label clipped ' + card.dataset.water);
                      if (card.querySelector('small') || card.querySelector('strong'))
                        problems.push('unexpected explanatory text ' + card.dataset.water);
                      if (card.textContent.trim() !== name.textContent.trim())
                        problems.push('extra text ' + card.dataset.water);
                      if (name.textContent.trim().length === 0) problems.push('empty name');
                      if (getComputedStyle(name).backgroundColor === 'rgba(0, 0, 0, 0)')
                        problems.push('name background transparent');
                      return problems;
                    })""")
                    self.assertEqual(issues, [])
                    discovered.extend(cards.evaluate_all("cards => cards.map(c => c.dataset.water)"))
                    button = self.page.locator("#bookPager [data-next]")
                    if button.is_disabled():
                        break
                    button.click()
                self.assertEqual(len(discovered), 13)
                self.assertEqual(len(set(discovered)), 13)
                self.page.locator("#dialogClose").click()

    def test_pages_cover_every_item_and_survive_resize(self):
        self.resize(320,568)
        self.page.goto(self.url + "storage.html")
        grid = self.page.locator("#collectionGrid")
        expect(grid.locator("[data-sell]").first).to_be_visible()
        seen = []
        while True:
            seen += grid.locator("[data-sell]").evaluate_all("(els) => els.map(e => e.dataset.sell)")
            next_page = self.page.locator("[data-next]")
            if next_page.is_disabled():
                break
            next_page.click()
        self.assertEqual(len(seen), 89)
        self.assertEqual(len(set(seen)), 89)
        self.resize(1024,768)
        self.assert_fits(COMMON + CONTROLS["storage.html"])
        self.page.locator("#search").fill("ปลาที่ไม่อยู่ในสมุด")
        expect(self.page.locator("#clearFilters")).to_be_visible()
        self.page.locator("#clearFilters").click()
        expect(self.page.locator("[data-prev]")).to_be_disabled()
        self.page.locator("#rarityFilter").select_option("rare")
        self.page.locator("#sellBatch").click()
        expect(self.page.locator("#dialogTitle")).to_have_text("ยืนยันการขาย")
        self.page.locator("#cancelSale").click()
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.gameData).inventory.length"), 89)

    def test_registered_art_is_one_to_one_and_unknown_species_are_text_only(self):
        result = self.page.evaluate("""async () => {
          const {locationList,fishAt} = await import('./js/locations.js');
          const {fishArt} = await import('./js/art.js');
          const {fishPortrait} = await import('./js/portraits.js');
          const known = locationList.flatMap(w => fishAt(w.id).map(f => ({...f,location:w.id})));
          const illustrated = known.filter(f => fishPortrait(f));
          const paths = illustrated.map(f => fishPortrait(f));
          await Promise.all([...new Set(paths)].map(name => {
            const img = new Image(); img.src = './assets/fish/'+name+'.webp'; return img.decode();
          }));
          const closeName = {name:'ปลายักษ์ลาวา',rarity:'epic',location:'lava'};
          const river = known.filter(f => f.location === 'river');
          const riverPaths = river.map(f => fishPortrait(f));
          const sea = known.filter(f => f.location === 'sea');
          const seaPaths = sea.map(f => fishPortrait(f));
          const deepseaPaths = known.filter(f => f.location === 'deepsea').map(f => fishPortrait(f));
          return { count:illustrated.length, distinct:new Set(paths).size,
            riverCount:riverPaths.length, riverVersioned:riverPaths.every(p => /^river-\d+-[0-9a-f]{12}$/.test(p)),
            seaCount:seaPaths.length, seaVersioned:seaPaths.every(p => /^sea-\d+-[0-9a-f]{12}$/.test(p)),
            deepseaCount:deepseaPaths.length, deepseaVersioned:deepseaPaths.every(p => /^deepsea-\d+-[0-9a-f]{12}$/.test(p)),
            deepseaLegacy:fishPortrait({name:'ปลาหัวใส'}), deepseaExact:fishPortrait({name:'ปลาหัวใส',location:'deepsea'}),
            deepseaWrong:fishArt({name:'ปลาหัวใส',location:'sea'}),
            unknown:fishArt(closeName), wrongWater:fishArt({name:'ปลานิล',location:'lava'}),
            old:fishPortrait({name:'ปลานิล'}), exact:fishPortrait({name:'ปลานิล',location:'river'}) };
        }""")
        self.assertEqual(result["count"], result["distinct"])
        with (ROOT / "docs/fish-art-coverage.csv").open(encoding="utf-8", newline="") as file:
            expected_illustrated = sum(
                row["art_status"] == "illustrated" for row in csv.DictReader(file)
            )
        self.assertEqual(result["count"], expected_illustrated)
        self.assertEqual(result["unknown"], "")
        self.assertEqual(result["wrongWater"], "")
        self.assertEqual(result["riverCount"], 45)
        self.assertTrue(result["riverVersioned"])
        self.assertEqual(result["seaCount"], 45)
        self.assertTrue(result["seaVersioned"])
        self.assertEqual(result["deepseaCount"], 45)
        self.assertTrue(result["deepseaVersioned"])
        self.assertRegex(result["deepseaExact"], r"^deepsea-305-[0-9a-f]{12}$")
        self.assertEqual(result["deepseaLegacy"], result["deepseaExact"])
        self.assertEqual(result["deepseaWrong"], "")
        self.assertRegex(result["exact"], r"^river-1-[0-9a-f]{12}$")
        self.assertEqual(result["old"], result["exact"])
        self.page.evaluate("""() => {
          const data = JSON.parse(localStorage.gameData);
          data.inventory.push({name:'ปลายักษ์ลาวา', rarity:'epic', location:'lava', weight:40, id:'unillustrated-test', status:'ธรรมดา'});
          localStorage.setItem('gameData', JSON.stringify(data));
        }""")
        self.page.reload()
        self.page.locator("#search").fill("ปลายักษ์ลาวา")
        unknown = self.page.locator('[data-species="ปลายักษ์ลาวา"]')
        expect(unknown).to_be_visible()
        expect(unknown.locator("img")).to_have_count(0)
        unknown.click()
        expect(self.page.locator("#dialogBody img.fish-art")).to_have_count(0)

    def test_tournament_is_a_bookmarkable_page_with_local_scores(self):
        self.page.evaluate("""() => localStorage.setItem('tournamentData', JSON.stringify({
          points:240,leaderboard:[{userId:'r',username:'Rin',points:370}]
        }))""")
        self.page.goto(self.url + "tournament.html")
        expect(self.page.locator("#tourPoints")).to_have_text("240")
        expect(self.page.locator("#tourButton")).to_have_attribute("aria-current","page")
        self.page.locator("#standingTab").click()
        expect(self.page.locator(".standing").first).to_contain_text("Rin")
        expect(self.page.locator(".standing.self")).to_contain_text("240")
        self.page.locator("#challengeTab").click()
        self.page.locator(".challenge-card").first.click()
        expect(self.page.locator("dialog[open]")).to_contain_text("รางวัล")
        self.page.keyboard.press("Escape")
        self.page.reload()
        expect(self.page.locator("#tourClock")).to_be_visible()
