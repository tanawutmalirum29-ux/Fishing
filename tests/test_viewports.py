import csv
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from player_context import guest_context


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
    "index.html": ("#actionButton", ".outfit-link", "#dockBaitLink", "#helpButton", "#islandButton", "#locationButton", "#guideButton", "#questButton", "#recentButton"),
    "shop.html": ("#tryLoadout", "#tankShop", ".shop-tabs button", "#shopGrid", ".shop-action", ".item-display"),
    "storage.html": ("#search", "#rarityFilter + .club-select-trigger", "#sellBatch", "#collectionGrid", ".specimen", ".sell-btn"),
    "museum.html": ("#search", "#rarityFilter + .club-select-trigger", "#sort + .club-select-trigger", "#collectionGrid", ".specimen"),
    "tournament.html": (".rank-tabs button", "#riftDoor", "#skinDesk", "#tourGrid", ".standing"),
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
        self.context = guest_context(self.browser, self.url)
        # Freeze only season/buff wall time. Playwright's whole-clock shim
        # replaces performance entries and animation frames, which would stop
        # these tests from exercising native WebKit viewport/resize timing.
        self.context.add_init_script("Date.now = () => Date.UTC(2026, 11, 18, 12);")
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url + "storage.html")
        expect(self.page.locator("#collectionGrid .collection-empty")).to_be_visible()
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
              const rail = el.closest(".horizontal-grid");
              const bounds = rail && rail !== el ? rail.getBoundingClientRect() : null;
              if (bounds && rail.dataset.singlePage !== "true") {
                if (r.width < 2 || r.height < 2 || r.top < bounds.top - 1 || r.bottom > bounds.bottom + 1) {
                  issues.push(sel+' outside rail vertically'); break;
                }
                // Offscreen columns are intentional; test their hit targets when scrolled into view.
                if (r.left < bounds.left - 1 || r.right > bounds.right + 1) continue;
              }
              if (r.width < 2 || r.height < 2 || r.top < -1 || r.left < -1 ||
                  r.bottom > innerHeight + 1 || r.right > innerWidth + 1) {
                issues.push(sel+' outside '+[r.x,r.y,r.width,r.height].map(Math.round));
                break;
              }
              const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              if (!el.contains(hit) && !el.disabled && !el.closest('[inert]')) { issues.push(sel+' covered by '+hit?.tagName); break; }
            }
          }
          scrollTo(innerWidth,innerHeight);
          if (scrollX > 1 || scrollY > 1) issues.push('window scrolled');
          return issues;
        }""", selectors)
        self.assertEqual(issues, [])

    def test_fish_details_and_profile_fit_without_scrolling(self):
        page = self.page
        page.goto(self.url)
        expect(page.locator("#actionButton")).to_be_enabled()
        page.evaluate("document.fonts.ready")

        def check(*buttons):
            for width, height in VIEWPORTS + [(1280, 747), (1024, 588)]:
                with self.subTest(width=width, height=height, controls=buttons):
                    self.resize(width, height)
                    self.assert_fits(("#dialogClose", *buttons))
                    self.assertEqual(page.evaluate("""() => {
                      const nodes = document.querySelectorAll('#clubDialog, #dialogBody, .fish-facts, .guide-tip, .player-summary, .player-options');
                      return [...nodes].filter(el => el.scrollHeight > el.clientHeight + 1 ||
                        el.scrollWidth > el.clientWidth + 1 || el.scrollTop > 0).map(el => [
                        el.id || el.className, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
                    }"""), [])

        page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          await changeSave(s => {
            s.tackle.ownedRods.push('sovereign');
            s.tackle.rod = 'sovereign';
            s.tackle.ownedLures.push('mutant');
            s.tackle.lure = 'mutant';
            s.museum['ปลาน้ำแข็งจิ๋ว'] = {count:311,heaviest:4,lastCaught:'2026-12-18'};
            s.heaviestFish.value = {name:'อสูรผู้ยิ่งใหญ่แห่งหลุมดำใต้สมุทร',weight:166650};
          });
          (await import('./js/guide.js')).guideDetail('ปลาน้ำแข็งจิ๋ว');
        }""")
        expect(page.locator(".fish-facts")).to_contain_text("0.2–0.8 กก.")
        expect(page.locator(".tip-summary b")).to_have_text("0%")
        check("#pinFish", "#targetPlan", "#rodPreview button", "#fitGuideRod")
        page.locator("#dialogClose").click()
        page.locator("#profileButton").click()
        check("#editProfile", "#googleLoginBtn", "#settingMusic", "#settingVolume",
              "#settingMotion + .club-select-trigger")
        page.locator("#editProfile").click()
        page.locator('[aria-controls="frameGrid"]').click()
        check("#saveProfile", "#frameGrid button", "#playerName")

    def test_fitting_room_fits_without_scrolling(self):
        self.page.goto(self.url + "shop.html")
        expect(self.page.locator("#tryLoadout")).to_be_visible()
        self.page.locator("#tryLoadout").click()
        # A long specialist name/effect, long location name, and maximum
        # combined purchase price exercise worst-case wrapping.
        self.page.locator('[data-fit="rod"]').select_option("sovereign")
        self.page.locator('[data-fit="lure"]').select_option("eclipse")
        self.page.locator("#fitWater").select_option("mooncrater")
        self.page.locator("#fitBuff").select_option("3")
        expect(self.page.locator("#wearSet")).to_have_attribute("data-cost", "95000000")
        for width, height in VIEWPORTS:
            with self.subTest(viewport=(width,height)):
                self.resize(width,height)
                expect(self.page.locator("#fitOdds tbody tr")).to_have_count(7)
                issues = self.page.evaluate("""() => {
                  const dlg = document.querySelector('#clubDialog');
                  const body = document.querySelector('#dialogBody');
                  const b = body.getBoundingClientRect();
                  const issues = [];
                  for (const el of dlg.querySelectorAll('.fit-art,.fit-stats > div,.fit-effect,.fit-odds-table tr,.fit-layout .club-select-trigger,#wearSet')) {
                    const r = el.getBoundingClientRect();
                    if (r.width < 2 || r.height < 2 || r.left < b.left-1 || r.right > b.right+1 ||
                        r.top < b.top-1 || r.bottom > b.bottom+1)
                      issues.push(el.className + ' ' + el.textContent + ' ' + [r.x,r.y,r.width,r.height].map(Math.round));
                    if (el.scrollWidth > el.clientWidth+2 && !el.classList.contains('club-select-trigger'))
                      issues.push('horizontal overflow '+el.textContent);
                  }
                  if (body.scrollHeight > body.clientHeight+1 || body.scrollWidth > body.clientWidth+1)
                    issues.push('body overflow '+[body.scrollHeight,body.clientHeight,body.scrollWidth,body.clientWidth]);
                  if (dlg.scrollHeight > dlg.clientHeight+1) issues.push('dialog overflow');
                  if (dlg.getBoundingClientRect().bottom > innerHeight+1 || scrollX || scrollY)
                    issues.push('viewport overflow');
                  return issues;
                }""")
                self.assertEqual(issues, [])
        self.page.locator("#dialogClose").click()

    def test_five_screens_fit_without_document_scroll(self):
        for route, selectors in CONTROLS.items():
            self.page.goto(self.url + route)
            expect(self.page.locator(selectors[0]).first).to_be_visible()
            self.page.evaluate("document.fonts.ready")
            for width, height in VIEWPORTS:
                with self.subTest(route=route, viewport=(width, height)):
                    self.resize(width, height)
                    self.assert_fits(COMMON + selectors)

    def test_quests_use_a_single_vertical_list_with_illustrated_rewards(self):
        self.page.goto(self.url)
        self.page.locator("#questButton").click()
        expect(self.page.locator("#dialogTitle")).to_have_text("ภารกิจของฉัน")
        expect(self.page.locator("#bookPager, [data-prev], [data-next]")).to_have_count(0)
        cards = self.page.locator(".quest-item")
        expect(cards).to_have_count(8)
        for label in ("เงิน", "ค่าประสบการณ์"):
            expect(cards.locator(f'.quest-rewards img[alt="{label}"]')).to_have_count(8)
        expect(cards.locator("progress")).to_have_count(8)
        grid = self.page.locator(".quest-grid")
        for width, height in [(1180,680), (820,1180), (390,844), (568,320), (280,653)]:
            with self.subTest(viewport=(width,height)):
                self.resize(width,height)
                self.assert_fits(("#dialogClose", "#rerollBtn", ".quest-grid"))
                height_left = grid.evaluate("""el => {
                  el.scrollTop = el.scrollHeight;
                  return el.scrollHeight - el.clientHeight;
                }""")
                if width < 600:
                    self.assertGreater(height_left,0)
                expect(cards.last).to_be_in_viewport()
                self.assertTrue(grid.evaluate("""el => el.scrollWidth <= el.clientWidth+1 &&
                  el.scrollTop + el.clientHeight >= el.scrollHeight-1 &&
                  el.parentElement.scrollTop === 0 && window.scrollY === 0"""))
        self.page.locator("#rerollBtn").click()
        expect(self.page.locator("#rerollBtn")).to_be_disabled()
        expect(self.page.locator("#rerollBtn")).to_contain_text("สุ่มใหม่ใน")
        expect(cards.first).to_be_in_viewport()
        expect(cards).to_have_count(8)
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()

    def test_dock_quest_art_matches_the_goal_and_shortcuts_keep_progress(self):
        page = self.page
        page.evaluate("""() => {
          const tasks = [
            {type:"catchCount",description:"จับปลาชนิดใดก็ได้ 3 ตัว"},
            {type:"catchLocation",location:"clocktower",description:"จับปลาที่หอนาฬิกาโบราณ 3 ตัว"},
            {type:"catchRarity",rarity:"legendary",description:"จับปลาระดับตำนาน 3 ตัว"},
            {type:"catchStatus",status:"คริสตัล",description:"จับปลาสถานะคริสตัล 3 ตัว"},
            {type:"catchWeight",minWeight:10,description:"จับปลาหนัก 10 กก. ขึ้นไป"},
            {type:"multi",conditions:[{field:"weight",op:">=",value:20}],description:"สะสมน้ำหนัก"},
            {type:"catchFishName",fishName:"ปลาสะสมเวลา",description:"จับปลาสะสมเวลา 3 ตัว"},
            {type:"catchFishName",fishName:"ปลาสิงโตน้ำจืด",description:"จับปลาสิงโตน้ำจืด 3 ตัว"}
          ];
          localStorage.setItem("quests", JSON.stringify(tasks.map((q,i) =>
            ({...q,id:"fixture/"+i,target:3,progress:1,rewardMoney:2040,rewardXP:357}))));
          localStorage.setItem("gameData",JSON.stringify({museum:{"ปลาสิงโตน้ำจืด":{count:1,heaviest:2}}}));
          localStorage.setItem("lastLocation","river");
        }""")
        self.resize(375, 667)
        page.goto(self.url)
        page.locator("#questButton").click()
        before = page.evaluate("localStorage.quests")
        cards = page.locator(".quest-item")
        expect(cards).to_have_count(8)
        for index, key in [(0,"count"), (2,"legendary"), (3,"คริสตัล"), (4,"weight"), (5,"multi")]:
            symbol = cards.nth(index).locator(".quest-symbol")
            expect(symbol).to_have_attribute("data-symbol", key)
            expect(cards.nth(index).locator("img.fish-art")).to_have_count(0)
            self.assertGreater(symbol.bounding_box()["width"], 40)
        expect(cards.nth(2).locator(".rarity.legendary")).to_have_text("ตำนาน")
        expect(cards.nth(3).locator(".status-banner")).to_have_text("คริสตัล")
        self.assertIn("/clocktower.webp", cards.nth(1).locator(".quest-scene").get_attribute("src"))
        expect(cards.nth(6).locator(".silhouette")).to_have_count(1)
        expect(cards.last.locator(".fish-art:not(.silhouette)")).to_have_count(1)
        cards.last.locator("[data-guide-fish]").click()
        expect(page.locator("#dialogTitle")).to_have_text("ปลาสิงโตน้ำจืด")
        expect(page.locator("#targetPlan")).to_be_visible()
        page.locator("#dialogClose").click()
        expect(cards.last).to_be_in_viewport()
        cards.nth(1).locator("[data-visit-water]").click()
        page.wait_for_function("localStorage.lastLocation === 'clocktower'")
        page.locator("#questButton").click()
        expect(cards.nth(1).locator(".quest-here")).to_be_visible()
        expect(cards.nth(1).locator("[data-visit-water]")).to_have_count(0)
        self.assertEqual(page.evaluate("localStorage.quests"), before)

    def test_each_season_tab_fits_mobile_tablet_and_desktop(self):
        self.page.goto(self.url + "tournament.html")
        for tab, card, count in [("standings", ".standing.empty-board", 1),
                                 ("missions", ".challenge-card", 6),
                                 ("rewards", ".rank-choice", 8),
                                 ("history", ".rank-reward", 1)]:
            self.page.locator(f'.rank-tabs [data-tab="{tab}"]').click()
            expect(self.page.locator("#tourGrid")).to_have_attribute("data-list", tab)
            expect(self.page.locator("#tourGrid " + card)).to_have_count(count)
            for width, height in [(280, 653), (320, 480), (568, 320), (760, 679),
                                  (768, 1024), (1024, 768), (1366, 768), (2560, 1440)]:
                with self.subTest(tab=tab, viewport=(width, height)):
                    self.resize(width, height)
                    self.assert_fits(COMMON + (".rank-tabs button", "#riftDoor", "#skinDesk", "#tourGrid", card))
                    rail = self.page.locator("#tourGrid")
                    self.assert_rail(rail, False if tab == "rewards" else None)
                    if tab == "rewards":
                        expect(rail).to_have_attribute("data-single-page", "true")
                        expect(rail.locator(card).last).to_be_in_viewport()

        self.page.locator('[data-tab="rewards"]').click()
        for width, height in [(320, 480), (568, 320), (1024, 768), (1366, 768)]:
            with self.subTest(rank_dialog=(width,height)):
                self.resize(width,height)
                rail = self.page.locator("#tourGrid")
                before = rail.bounding_box()
                try:
                    self.page.locator('[data-rank="Poseidon"]').click()
                    expect(self.page.locator("#clubDialog[open] #rankDetails")).to_be_visible()
                    expect(self.page.locator("#rankDetails .rank-star-step")).to_have_count(3)
                    self.assert_fits(("#dialogClose", "#dialogBody"))
                    self.assertEqual(rail.bounding_box(), before)
                    self.assertTrue(self.page.locator("#dialogBody").evaluate("""el => {
                      el.scrollTop = el.scrollHeight;
                      return el.scrollWidth <= el.clientWidth + 1 && window.scrollY === 0;
                    }"""))
                    expect(self.page.locator(".rank-detail-footnote")).to_be_in_viewport()
                finally:
                    if self.page.locator("#clubDialog").is_visible():
                        self.page.locator("#dialogClose").click()
                expect(self.page.locator("#rankDetails")).to_be_hidden()
                self.assertEqual(rail.bounding_box(), before)
                self.assert_fits(COMMON + ("#tourGrid", ".rank-choice"))

    def assert_rail(self, grid, overflowing=None):
        info = grid.evaluate("""el => ({
          width: el.clientWidth, scrollWidth: el.scrollWidth,
          height: el.clientHeight, scrollHeight: el.scrollHeight,
          scrollbar: getComputedStyle(el).scrollbarWidth,
          overflowY: getComputedStyle(el).overflowY,
          left: el.scrollLeft
        })""")
        self.assertEqual(info["scrollbar"], "none")
        self.assertEqual(info["overflowY"], "hidden")
        # Fractional fixed-grid rows can round one or two CSS pixels upward
        # in Firefox/WebKit even with hidden scrollbars and fully visible cards.
        tolerance = 3 if grid.get_attribute("data-single-page") == "true" else 1
        self.assertLessEqual(info["scrollHeight"], info["height"] + tolerance)
        if overflowing is not None:
            self.assertEqual(info["scrollWidth"] > info["width"] + 1, overflowing)
        return info

    def test_shop_scroll_shows_every_illustrated_product_and_bait_fits(self):
        self.resize(390, 720)
        self.page.goto(self.url + "shop.html")
        grid = self.page.locator("#shopGrid")
        for kind, count in [("rod", 14), ("lure", 15), ("mod", 12), ("boost", 4), ("bait", 4)]:
            self.page.locator(f'[data-kind="{kind}"]').click()
            cards = grid.locator("[data-product]")
            expect(cards).to_have_count(count)
            ids = cards.evaluate_all("(els) => els.map(e => e.dataset.product)")
            self.assertEqual(len(set(ids)), count)
            self.assertTrue(cards.locator("img:not(.coin)").evaluate_all(
                "(els) => Promise.all(els.map(i => i.decode())).then(() => els.every(i => i.naturalWidth > 0))"
            ))
            self.assert_rail(grid, kind in ("rod", "lure", "mod"))
            if kind in ("rod", "lure", "mod"):
                cards.last.scroll_into_view_if_needed()
                expect(cards.last).to_be_in_viewport()
                self.assertGreater(grid.evaluate("el => el.scrollLeft"), 0)
                self.assert_fits(COMMON + CONTROLS["shop.html"])
            if kind == "mod":
                self.resize(1280,742)
                self.assert_rail(grid, False)
                self.assert_fits(COMMON + CONTROLS["shop.html"])
                self.resize(390,720)
        expect(self.page.locator("#shopPager")).to_have_count(0)
        for width, height in VIEWPORTS:
            with self.subTest(bait_viewport=(width,height)):
                self.resize(width, height)
                self.assert_rail(grid, False)
                self.assert_fits(COMMON + CONTROLS["shop.html"])
                self.assertEqual(grid.evaluate("el => el.scrollLeft"), 0)

    def test_shop_tabs_and_lure_art_stay_aligned(self):
        self.page.goto(self.url + "#shop/lure")
        tabs = self.page.locator(".shop-tabs button")
        expect(tabs).to_have_count(5)
        self.page.evaluate("document.fonts.ready")
        for size in [(360, 800), (320, 568), (390, 844), (568, 320), (1280, 720)]:
            with self.subTest(size=size):
                self.resize(*size)
                positions = []
                for kind in ("bait", "boost", "lure"):
                    self.page.locator(f'[data-kind="{kind}"]').click()
                    expect(self.page.locator("#shopBait")).to_be_visible()
                    positions.append(tabs.evaluate_all("""buttons => buttons.map(b => {
                      const {x,y,width,height} = b.getBoundingClientRect();
                      return [x,y,width,height];
                    })"""))
                self.assertEqual(positions[0], positions[1])
                self.assertEqual(positions[0], positions[2])
                cards = self.page.locator('#shopGrid [data-category="lure"]')
                expect(cards).to_have_count(15)
                metrics = cards.evaluate_all("""cards => cards.map(card => {
                  const find = sel => card.querySelector(sel);
                  const frame = find('.item-display'), img = find('.gear-art'), text = find('p');
                  return [frame.clientWidth, frame.clientHeight, img.clientWidth, img.clientHeight,
                    text.getBoundingClientRect().bottom - find('.shop-action').getBoundingClientRect().top];
                })""")
                *dimensions, overlaps = zip(*metrics)
                self.assertLessEqual(max(overlaps), 1)
                for dimension in dimensions:
                    self.assertGreater(min(dimension), 0)
                    self.assertLessEqual(max(dimension) - min(dimension), 1)
                font = "el => parseFloat(getComputedStyle(el).fontSize)"
                self.assertLess(self.page.locator('[data-product="eclipse"] p').evaluate(font),
                                self.page.locator('[data-product="wood"] p').evaluate(font))

    def test_potion_shop_and_bag_at_all_viewports(self):
        self.page.goto(self.url + "#shop/boost")
        grid = self.page.locator("#shopGrid")
        expect(grid.locator("[data-product]")).to_have_count(4)
        for width, height in VIEWPORTS:
            with self.subTest(shop=(width, height)):
                self.resize(width, height)
                self.assert_rail(grid, False)
                self.assert_fits(COMMON + ("#openBag", ".shop-tabs button", ".shop-action", ".potion-art"))
        self.page.locator("#openBag").click()
        expect(self.page.locator(".bag-card")).to_have_count(4)
        expect(self.page.locator(".target")).to_have_count(6)

        def check_panel():
            self.assertTrue(self.page.evaluate("""() => {
                const bag = document.querySelector(".bag-screen");
                bag.scrollTop = 100;
                return bag.scrollTop === 0 && [bag, ...bag.querySelectorAll(
                  ".bag-layout,.bag-stock,.bag-card,.bag-resources,.expedition,.target"
                )].filter(e => e.getClientRects().length).every(e =>
                  e.clientWidth > 0 && e.scrollWidth <= e.clientWidth + 2 &&
                  e.clientHeight > 0 && e.scrollHeight <= e.clientHeight + 2);
            }"""))

        for width, height in VIEWPORTS:
            with self.subTest(bag=(width, height)):
                self.resize(width, height)
                self.assert_fits(COMMON + (".bag-actions a", "#potionHelp", ".bag-resources > *", ".buy-potion"))
                check_panel()
                tabs = self.page.locator("#expeditionJump").is_visible()
                if tabs:
                    self.page.locator("#expeditionJump").click()
                self.assert_fits((".target", ".expedition-reward button"))
                check_panel()
                if tabs:
                    self.page.locator("#stockJump").click()
        # Portrait tablets must use the available height for full-width potion art,
        # rather than four narrow vertical cards in a 2x2 grid.
        for width, height in [(768, 1024), (820, 1180), (1024, 1366)]:
            with self.subTest(portrait_potions=(width, height)):
                self.resize(width, height)
                self.assert_fits((".bag-card .buy-potion", ".target", ".expedition-reward button"))
                check_panel()
                self.assertTrue(self.page.evaluate("""() => {
                    const cards = [...document.querySelectorAll('.bag-card')];
                    const rects = cards.map(c => c.getBoundingClientRect());
                    return cards.length === 4 && cards.every((card,i) => {
                        const r = rects[i], art = card.querySelector('.potion-art').getBoundingClientRect();
                        return r.width > r.height && Math.abs(r.left-rects[0].left) < 2 &&
                            (!i || r.top >= rects[i-1].bottom) &&
                            Math.abs(art.width-card.clientWidth) < 2 &&
                            Math.abs(art.height-card.clientHeight) < 2;
                    });
                }"""))
        self.resize(320, 568)
        self.page.locator("#expeditionJump").click()
        expect(self.page.locator(".target").last).to_be_in_viewport()
        self.page.locator(".target").last.click()
        expect(self.page.locator("#visitTarget")).to_be_visible()

    def test_local_drag_wheel_and_clicks_do_not_move_document(self):
        self.resize(320, 568)
        # Populate a cached online response only in this scrolling fixture.
        self.page.evaluate("""() => {
          const data = JSON.parse(localStorage.gameData);
          const board = Array.from({length:100},(_,i) => ({name:'Test '+i, avatar:'cat', rp:200-i, place:i+1}));
          data.onlineRank = {season:data.season,place:0,board,cutoff:101,now:Date.now()};
          localStorage.gameData = JSON.stringify(data);
        }""")
        for route, grid_id, cards in [
            ("shop", "#shopGrid", "[data-preview]"),
            ("storage", "#collectionGrid", ".specimen"),
            ("museum", "#collectionGrid", ".specimen"),
            ("tournament", "#tourGrid", ".challenge-card"),
            ("standings", "#tourGrid", ".standing"),
        ]:
            with self.subTest(route=route):
                self.page.goto(self.url + ("tournament" if route == "standings" else route) + ".html")
                if route in ("tournament", "standings"):
                    self.page.locator("#challengeTab" if route == "tournament" else "#standingTab").click()
                grid = self.page.locator(grid_id)
                expect(grid.locator(cards).first).to_be_visible()
                self.assert_rail(grid, True)
                header = self.page.locator("#clubHeader").bounding_box()
                target = grid.locator(cards).first.bounding_box()
                self.assertIsNotNone(target)
                x = target["x"] + target["width"] * .8
                y = target["y"] + target["height"] * .5
                self.page.mouse.move(x, y)
                self.page.mouse.down()
                self.page.mouse.move(x - min(100, target["width"]*.55), y, steps=8)
                self.page.mouse.up()
                self.page.wait_for_function("id => document.querySelector(id).scrollLeft > 0", arg=grid_id)
                expect(self.page.locator("dialog[open]")).to_have_count(0)
                self.assertEqual(self.page.locator("#clubHeader").bounding_box(), header)
                grid.evaluate("el => el.scrollLeft = 0")
                grid.hover()
                self.page.mouse.wheel(500, 0)
                self.page.wait_for_function("id => document.querySelector(id).scrollLeft > 0", arg=grid_id)
                grid.locator(cards).last.scroll_into_view_if_needed()
                expect(grid.locator(cards).last).to_be_in_viewport()
                if route != "standings":
                    grid.locator(cards).last.click()
                    expect(self.page.locator("dialog[open]")).to_be_visible()
                    self.page.keyboard.press("Escape")
                self.assertEqual(self.page.evaluate("[scrollX,scrollY]"), [0,0])
                self.assertEqual(grid.evaluate("el => el.scrollTop"), 0)
                self.assertEqual(grid.evaluate("el => getComputedStyle(el).outlineStyle"), "none")

    def test_horizontal_rails_have_no_pointer_focus_outline(self):
        self.resize(820, 680)
        for route, selector in [
            ("shop", "#shopGrid"), ("storage", "#collectionGrid"),
            ("museum", "#collectionGrid"), ("tournament", "#tourGrid"),
        ]:
            with self.subTest(route=route):
                self.page.goto(self.url + route + ".html")
                rail = self.page.locator(selector)
                expect(rail).to_be_visible()
                self.page.locator("#clubHeader").click(position={"x": 2, "y": 2})
                # Browsers differ on whether a pointer-focused scroll region
                # matches :focus-visible. Explicitly focus it to cover either.
                rail.evaluate("el => el.focus({preventScroll:true})")
                self.assertEqual(rail.evaluate("el => getComputedStyle(el).outlineStyle"), "none")
                self.page.keyboard.press("ArrowRight")
                self.assertEqual(rail.evaluate("el => getComputedStyle(el).outlineStyle"), "solid")
                self.page.locator("#clubHeader").click(position={"x": 2, "y": 2})
                rail.evaluate("el => el.focus({preventScroll:true})")
                self.assertEqual(rail.evaluate("el => getComputedStyle(el).outlineStyle"), "none")
        self.page.goto(self.url + "index.html")
        for button in ["#locationButton", "#guideButton"]:
            with self.subTest(button=button):
                self.page.locator(button).click()
                rail = self.page.locator("#bookGrid")
                expect(rail).to_be_visible()
                rail.evaluate("el => el.focus({preventScroll:true})")
                self.assertEqual(rail.evaluate("el => getComputedStyle(el).outlineStyle"), "none")
                self.page.keyboard.press("ArrowRight")
                self.assertEqual(rail.evaluate("el => getComputedStyle(el).outlineStyle"), "solid")
                self.page.locator("#dialogClose").click()

    def test_touch_swipe_is_local_and_does_not_activate_cards(self):
        if os.getenv("BROWSER_ENGINE", "chromium") != "chromium":
            self.skipTest("Native CDP touch input is Chromium-specific; drag and viewport tests cover all engines")
        context = guest_context(self.browser, self.url, viewport={"width":390,"height":720}, has_touch=True, is_mobile=True)
        try:
            page = context.new_page()
            session = context.new_cdp_session(page)
            page.goto(self.url + "shop.html")
            expect(page.locator("#shopGrid [data-preview]").first).to_be_visible()
            grid = page.locator("#shopGrid")
            before = page.locator("#clubHeader").bounding_box()
            box = grid.bounding_box()
            x, y = int(box["x"] + box["width"] * .8), int(box["y"] + box["height"] * .2)
            session.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[{"x":x,"y":y}]})
            for distance in range(15, 181, 15):
                session.send("Input.dispatchTouchEvent", {"type":"touchMove", "touchPoints":[{"x":x-distance,"y":y}]})
            session.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
            page.wait_for_function("document.querySelector('#shopGrid').scrollLeft > 20")
            expect(page.locator("dialog[open]")).to_have_count(0)
            self.assertEqual(page.locator("#clubHeader").bounding_box(), before)
            self.assertEqual(page.evaluate("[scrollX,scrollY]"), [0,0])
            # Native touch gestures can continue as a compositor fling
            # after touchEnd; Chromium may consume a tap to stop that fling.
            # Wait until the rail has been stationary for 300ms, then verify
            # a genuine touchscreen tap on the fixed toolbar.
            page.evaluate("""() => new Promise(resolve => {
              const rail = document.querySelector('#shopGrid');
              let left = rail.scrollLeft, stableSince = performance.now();
              function check(now) {
                if (rail.scrollLeft !== left) {
                  left = rail.scrollLeft;
                  stableSince = now;
                }
                if (now - stableSince >= 300) resolve();
                else requestAnimationFrame(check);
              }
              requestAnimationFrame(check);
            })""")
            bait_tab = page.locator('[data-kind="bait"]')
            bait_tab.tap()
            expect(bait_tab).to_have_attribute("aria-pressed", "true")
            expect(grid.locator("[data-product]")).to_have_count(4)
            self.assertFalse(grid.evaluate("el => el.scrollWidth > el.clientWidth + 1"))
        finally:
            context.close()

    def test_dock_type_and_long_rewards_fit_after_rotation(self):
        self.page.goto(self.url)
        expect(self.page.locator("#actionButton")).to_be_enabled()
        # Keep the longest lines visible while resizing, without timing a random catch.
        self.page.evaluate("""async () => {
            const el = id => document.getElementById(id);
            el('scene').dataset.state = 'caught';
            el('waterName').textContent = 'ดินแดนเหนือเมฆ';
            el('catchReveal').hidden = false;
            el('catchReveal').style.animation = 'none';
            const {catchSummary} = await import('./js/art.js');
            el('catchReveal').innerHTML = catchSummary({
              fish:{name:'จิตวิญญาณเทพเจ้าสายน้ำนิรันดร์',hp:0,weight:33330,rarity:'cosmic',status:'สายรุ้ง'},
              first:true,discoveryGold:15000,autoSale:123456.78
            });
            el('phaseTitle').textContent = 'จับปลาได้แล้ว';
            el('phaseHint').textContent = '+123,456.78 G · +13,742 XP · +100 RP · ภารกิจ +100 RP';
            el('dockBait').textContent = '999';
            await document.fonts.ready;
        }""")
        sizes = {}
        for width, height in [(1280, 742), (820, 680), (280, 653), (320, 480), (390, 844),
                              (510, 320), (568, 320), (640, 360), (812, 375), (1024, 768)]:
            with self.subTest(viewport=(width, height)):
                self.resize(width, height)
                issues, sizes[width] = self.page.evaluate("""() => {
                    const el = selector => document.querySelector(selector);
                    const box = selector => el(selector).getBoundingClientRect();
                    const issues = [];
                    for (const [a,b] of [['.scene-toolbar','#catchReveal'],['#catchReveal','.dock-outfit'],
                                        ['#phaseTitle','#phaseHint'],['#phaseHint','#actionButton']]) {
                        const x = box(a), y = box(b);
                        // Rectangle intersection must be symmetric: in the compact
                        // landscape console the hint is BELOW the action button.
                        // Keep the 1px subpixel allowance, but test all four edges.
                        const overlapX = Math.min(x.right,y.right) - Math.max(x.left,y.left);
                        const overlapY = Math.min(x.bottom,y.bottom) - Math.max(x.top,y.top);
                        if (overlapX > 1 && overlapY > 1) issues.push(a+' overlaps '+b+' '+JSON.stringify({
                            a:[x.left,x.top,x.width,x.height], b:[y.left,y.top,y.width,y.height]
                        }));
                    }
                    for (const sel of ['#phaseHint','#catchReveal','#dockBaitLink','#phaseTitle']) {
                        const node = el(sel);
                        if (node.scrollWidth > node.clientWidth+2 || node.scrollHeight > node.clientHeight+2)
                            issues.push(sel+' clipped '+JSON.stringify({width:node.clientWidth,scrollWidth:node.scrollWidth,height:node.clientHeight,scrollHeight:node.scrollHeight,lineHeight:getComputedStyle(node).lineHeight}));
                    }
                    return [issues, ['#phaseTitle','#catchReveal strong','.dock-outfit','#actionButton']
                        .map(s => parseFloat(getComputedStyle(el(s)).fontSize))];
                }""")
                self.assertEqual(issues, [])
        for small, large in zip(sizes[320], sizes[1280]):
            self.assertLess(small, large)

    def test_potion_positions_stay_fixed_during_fight_and_catch(self):
        self.page.goto(self.url)
        expect(self.page.locator("#actionButton")).to_be_enabled()
        self.page.evaluate("""async () => {
            const {changeSave} = await import('./js/save.js');
            await changeSave(s => {
                for (const kind of ['money','xp','weight','luck'])
                    s.bag.expiresAt[kind] = Date.now() + 270000;
            });
            const result = document.querySelector('#catchReveal');
            result.style.animation = 'none';
            const {catchSummary} = await import('./js/art.js');
            result.innerHTML = catchSummary({
              fish:{name:'จิตวิญญาณเทพเจ้าสายน้ำนิรันดร์',hp:0,weight:33330,rarity:'cosmic',status:'สายรุ้ง'},
              first:true,discoveryGold:15000,autoSale:123456.78
            });
            document.querySelector('#fishHealthValue').textContent = '100 HP';
            document.querySelector('#fishHealthCue').textContent = 'ค่อยดึง';
            document.querySelector('#battleFlash').textContent = 'PERFECT!';
            document.querySelector('#battleFlash').dataset.tone = 'perfect';
            await document.fonts.ready;
        }""")
        expect(self.page.locator("#dockBoosts time")).to_have_count(4)
        for w,h in [(1280,742),(820,680),(390,844),(320,568),(320,480),(280,653),
                    (510,320),(568,320),(640,360),(667,375),(844,390)]:
            with self.subTest(viewport=(w,h)):
                self.resize(w,h)
                issues = self.page.evaluate("""() => {
                    const el = sel => document.querySelector(sel);
                    const box = sel => el(sel).getBoundingClientRect();
                    const positions = () => [...el('#dockBoosts').children].map(child => {
                        const b = child.getBoundingClientRect();
                        return [b.x,b.y,b.width,b.height].map(Math.round);
                    });
                    const issues = [];
                    function separate(a,b) {
                        const x = box(a), y = box(b);
                        if (x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom)
                            issues.push(a + ' overlaps ' + b + ' ' + JSON.stringify({
                                a:[x.left,x.top,x.width,x.height], b:[y.left,y.top,y.width,y.height],
                                scene:[box('#scene').width,box('#scene').height]
                            }));
                    }
                    let before;
                    for (const phase of ['ready','casting','waiting','reeling','caught','escaped']) {
                        el('#scene').dataset.state = phase;
                        el('#catchReveal').hidden = phase !== 'caught';
                        for (const sel of ['#fishBattleHud','#fishHealth','#battleFlash','#catchProgress','#meter'])
                            el(sel).hidden = phase !== 'reeling';
                        const current = JSON.stringify(positions());
                        if (phase === 'ready') before = current;
                        const timers = box('#dockBoosts'), scene = box('#scene');
                        if (!timers.width || current !== before || scene.bottom - timers.bottom > 12 ||
                            timers.bottom > scene.bottom || timers.right > scene.right)
                            issues.push('timer position changed during ' + phase);
                        if (phase === 'caught') {
                            separate('#catchReveal','#dockBoosts');
                            separate('#catchReveal','.scene-toolbar');
                        }
                        if (phase === 'reeling') {
                            for (const x of [40,53,66]) for (const y of [71.7,81.3]) {
                                el('#lineEnd').style.transform = 'translate('+x+'%,'+y+'%)';
                                el('#scene').style.setProperty('--fish-x',x+'%');
                                el('#scene').style.setProperty('--fish-y',y+'%');
                                separate('#fishBattleHud','#dockBoosts');
                                separate('#fishBattleHud','.scene-toolbar');
                                const hud = box('#fishBattleHud'), tension = box('#meter'), progress = box('#catchProgress');
                                if (hud.left<scene.left || hud.right>scene.right || hud.top<scene.top || hud.bottom>scene.bottom)
                                    issues.push('HUD outside scene');
                                const command = box('.battle-command');
                                if (command.bottom > tension.top || tension.bottom > progress.top)
                                    issues.push('HUD rows out of order');
                                separate('#fishHealth','#dockBoosts');
                                separate('#fishHealth','#battleFlash');
                                const hp = box('#fishHealth');
                                if (hp.left<scene.left || hp.right>scene.right || hp.bottom>scene.bottom)
                                    issues.push('HP outside scene');
                                const cue = box('#fishHealthCue'), value = box('#fishHealthValue'), flash = box('#battleFlash');
                                if (cue.left < hud.left-1 || cue.right > hud.right+1 || cue.bottom > tension.top ||
                                    progress.right > value.left+1 || value.right > hp.right+1 ||
                                    (flash.width && cue.right > flash.left+1))
                                    issues.push('HUD guidance or progress overlaps at '+x+'/'+y);
                            }
                        }
                    }
                    return issues;
                }""")
                self.assertEqual(issues, [])

    def test_reeling_after_rotation_keeps_controls_reachable(self):
        self.page.goto(self.url)
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        for width, height in [(320,480),(667,375),(280,653),(844,390),(1024,768)]:
            with self.subTest(viewport=(width,height)):
                self.resize(width,height)
                self.assert_fits(COMMON + ("#actionButton", "#meter", "#phaseTitle", "#guideButton"))
                self.assertTrue(self.page.locator("#fishHealth").evaluate("""health => {
                    const hp = health.getBoundingClientRect();
                    const scene = health.closest(".scene").getBoundingClientRect();
                    return hp.width > 0 && hp.left >= scene.left && hp.right <= scene.right &&
                           hp.top >= scene.top && hp.bottom <= scene.bottom;
                }"""))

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
                expect(self.page.locator("#bookGrid")).to_have_class(__import__("re").compile("horizontal-grid"))
                expect(self.page.locator("#bookPager")).to_have_count(0)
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
        # Names remain on an opaque strip BELOW the artwork; the only allowed
        # extra content is the requested compact level/countdown buff badge.
        for width, height in [(1474, 850), (820, 680), (390, 720), (320, 568)]:
            with self.subTest(viewport=(width, height)):
                self.resize(width, height)
                self.page.goto(self.url + "index.html")
                expect(self.page.locator("#locationButton")).to_be_enabled()
                self.page.locator("#locationButton").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
                # All maps are present in one horizontal rail; the saved map
                # is initially brought into view, even on a narrow screen.
                grid = self.page.locator("#bookGrid")
                cards = grid.locator(".water-choice")
                expect(cards).to_have_count(13)
                expect(grid.locator(".chosen")).to_be_in_viewport()
                self.assert_rail(grid)
                issues = cards.evaluate_all("""async cards => {
                      const {activeBuff} = await import('./js/locations.js');
                      const buff = activeBuff();
                      return cards.flatMap(card => {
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
                      const badge = card.querySelector('.water-buff');
                      if (!badge || card.querySelectorAll('.water-buff').length !== 1)
                        problems.push('missing or duplicate buff marker ' + card.dataset.water);
                      const otherText = [...card.querySelectorAll('small,strong')].some(el => !badge?.contains(el));
                      if (otherText) problems.push('unexpected explanatory text ' + card.dataset.water);
                      const clone = card.cloneNode(true);
                      clone.querySelector('.water-buff')?.remove();
                      if (clone.textContent.trim() !== name.textContent.trim())
                        problems.push('extra text ' + card.dataset.water);
                      if (badge) {
                        const expected = buff?.water.id === card.dataset.water;
                        if (badge.hidden === expected) problems.push('incorrect buff visibility ' + card.dataset.water);
                        if (expected) {
                          if (badge.querySelector('b')?.textContent !== 'Lv.' + buff.level)
                            problems.push('wrong buff level ' + card.dataset.water);
                          if (!/^\\d{1,2}:\\d{2}$/.test(badge.querySelector('small')?.textContent || ''))
                            problems.push('missing countdown ' + card.dataset.water);
                          const br = badge.getBoundingClientRect();
                          if (br.left < cr.left - 1 || br.right > cr.right + 1 || br.top < cr.top - 1 || br.bottom > cr.bottom + 1)
                            problems.push('badge clipped ' + card.dataset.water);
                        }
                      }
                      if (name.textContent.trim().length === 0) problems.push('empty name');
                      if (getComputedStyle(name).backgroundColor === 'rgba(0, 0, 0, 0)')
                        problems.push('name background transparent');
                      return problems;
                    })}""")
                self.assertEqual(issues, [])
                discovered = cards.evaluate_all("cards => cards.map(c => c.dataset.water)")
                self.assertEqual(len(set(discovered)), 13)
                cards.first.scroll_into_view_if_needed()
                expect(cards.first).to_be_in_viewport()
                cards.last.scroll_into_view_if_needed()
                expect(cards.last).to_be_in_viewport()
                self.page.locator("#dialogClose").click()

    def test_map_and_guide_swipe_keep_modal_and_document_fixed(self):
        self.resize(320, 568)
        self.page.goto(self.url + "index.html")
        for button, card_selector in [("#locationButton", ".water-choice"), ("#guideButton", ".specimen")]:
            with self.subTest(button=button):
                self.page.locator(button).click()
                grid = self.page.locator("#bookGrid")
                expect(grid.locator(card_selector).first).to_be_visible()
                self.assert_rail(grid, True)
                expect(self.page.locator("#bookPager")).to_have_count(0)
                grid.evaluate("el => el.scrollLeft = 0")
                head = self.page.locator(".dialog-head").bounding_box()
                toolbar = self.page.locator(".book-toolbar").bounding_box()
                title = self.page.locator("#dialogTitle").inner_text()
                target = grid.locator(card_selector).first.bounding_box()
                x = target["x"] + target["width"] * .8
                y = target["y"] + target["height"] * .5
                self.page.mouse.move(x, y)
                self.page.mouse.down()
                self.page.mouse.move(x - min(100, target["width"] * .55), y, steps=8)
                self.page.mouse.up()
                self.page.wait_for_function("document.querySelector('#bookGrid').scrollLeft > 0")
                expect(self.page.locator("#dialogTitle")).to_have_text(title)
                self.assertEqual(self.page.locator(".dialog-head").bounding_box(), head)
                self.assertEqual(self.page.locator(".book-toolbar").bounding_box(), toolbar)
                grid.locator(card_selector).last.scroll_into_view_if_needed()
                expect(grid.locator(card_selector).last).to_be_in_viewport()
                self.assertEqual(self.page.evaluate("[scrollX,scrollY,document.querySelector('#dialogBody').scrollTop]"), [0,0,0])
                self.page.locator("#dialogClose").click()
                expect(self.page.locator("#clubDialog")).not_to_be_visible()

    def test_touch_swipe_map_and_guide_without_selecting(self):
        if os.getenv("BROWSER_ENGINE", "chromium") != "chromium":
            self.skipTest("Native CDP touch input is Chromium-specific")
        context = guest_context(self.browser, self.url, viewport={"width":390,"height":720}, has_touch=True, is_mobile=True)
        try:
            page = context.new_page()
            session = context.new_cdp_session(page)
            page.goto(self.url + "index.html")
            expect(page.locator("#locationButton")).to_be_enabled()
            original_water = page.locator("#waterName").inner_text()
            for button, cards in [("#locationButton", ".water-choice"), ("#guideButton", ".specimen")]:
                with self.subTest(button=button):
                    page.locator(button).tap()
                    grid = page.locator("#bookGrid")
                    expect(grid.locator(cards).first).to_be_visible()
                    title = page.locator("#dialogTitle").inner_text()
                    head = page.locator(".dialog-head").bounding_box()
                    toolbar = page.locator(".book-toolbar").bounding_box()
                    box = grid.bounding_box()
                    x, y = int(box["x"] + box["width"] * .8), int(box["y"] + box["height"] * .2)
                    session.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[{"x":x,"y":y}]})
                    for distance in range(15, 181, 15):
                        session.send("Input.dispatchTouchEvent", {"type":"touchMove", "touchPoints":[{"x":x-distance,"y":y}]})
                    session.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
                    page.wait_for_function("document.querySelector('#bookGrid').scrollLeft > 20")
                    expect(page.locator("#dialogTitle")).to_have_text(title)
                    expect(page.locator("#waterName")).to_have_text(original_water)
                    self.assertEqual(page.locator(".dialog-head").bounding_box(), head)
                    self.assertEqual(page.locator(".book-toolbar").bounding_box(), toolbar)
                    self.assertEqual(page.evaluate("[scrollX,scrollY,document.querySelector('#dialogBody').scrollTop]"), [0,0,0])
                    # Let the compositor finish the native fling before the next tap.
                    page.evaluate("""() => new Promise(resolve => {
                      const rail = document.querySelector('#bookGrid');
                      let left = rail.scrollLeft, since = performance.now();
                      function check(now) {
                        if (rail.scrollLeft !== left) { left = rail.scrollLeft; since = now; }
                        if (now - since >= 300) resolve(); else requestAnimationFrame(check);
                      }
                      requestAnimationFrame(check);
                    })""")
                    page.locator("#dialogClose").tap()
                    expect(page.locator("#clubDialog")).not_to_be_visible()
        finally:
            context.close()

    def test_map_and_guide_fit_all_viewports(self):
        self.page.goto(self.url + "index.html")
        for button, cards in [("#locationButton", ".water-choice"), ("#guideButton", ".specimen")]:
            self.page.locator(button).click()
            grid = self.page.locator("#bookGrid")
            for width, height in VIEWPORTS:
                with self.subTest(button=button, viewport=(width,height)):
                    self.resize(width, height)
                    self.assert_rail(grid)
                    result = self.page.evaluate("""selector => {
                      const dialog = document.querySelector('#clubDialog'), body = document.querySelector('#dialogBody');
                      const rail = document.querySelector('#bookGrid'), b = rail.getBoundingClientRect();
                      const close = document.querySelector('#dialogClose').getBoundingClientRect();
                      return {
                        fixed: !scrollX && !scrollY && !body.scrollTop && !body.scrollLeft,
                        fits: b.width > 0 && b.height > 0 && b.left >= -1 && b.right <= innerWidth+1 &&
                          b.top >= close.bottom-1 && b.bottom <= innerHeight+1 &&
                          dialog.getBoundingClientRect().bottom <= innerHeight+1,
                        cardsFit: [...rail.querySelectorAll(selector)].every(c => {
                          const r = c.getBoundingClientRect();
                          return r.top >= b.top-1 && r.bottom <= b.bottom+1 && r.width > 0 && r.height > 0;
                        })
                      };
                    }""", cards)
                    self.assertTrue(all(result.values()), result)
            self.page.locator("#dialogClose").click()

    def test_scroll_covers_every_item_and_survives_resize(self):
        self.resize(320,568)
        self.page.goto(self.url + "storage.html")
        grid = self.page.locator("#collectionGrid")
        expect(grid.locator("[data-sell]")).to_have_count(89)
        seen = grid.locator("[data-sell]").evaluate_all("(els) => els.map(e => e.dataset.sell)")
        self.assertEqual(len(set(seen)), 89)
        self.assert_rail(grid, True)
        grid.locator("[data-sell]").last.scroll_into_view_if_needed()
        expect(grid.locator("[data-sell]").last).to_be_in_viewport()
        self.resize(1024,768)
        expect(grid.locator("[data-sell]")).to_have_count(89)
        self.assert_fits(COMMON + CONTROLS["storage.html"])
        self.page.locator("#search").fill("ปลาที่ไม่อยู่ในสมุด")
        expect(self.page.locator("#clearFilters")).to_be_visible()
        self.page.locator("#clearFilters").click()
        self.assertEqual(grid.evaluate("el => el.scrollLeft"), 0)
        self.page.locator("#rarityFilter").select_option("rare")
        self.page.locator("#sellBatch").click()
        expect(self.page.locator("#dialogTitle")).to_have_text("ยืนยันการขาย")
        self.page.locator("#cancelSale").click()
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.gameData).inventory.length"), 89)

    def test_registered_art_is_one_to_one_and_unknown_species_are_text_only(self):
        result = self.page.evaluate(r"""async () => {
          const {locationList,fishAt} = await import('./js/locations.js');
          const {riftWater} = await import('./js/rift.js');
          const {fishArt} = await import('./js/art.js');
          const {fishPortrait} = await import('./js/portraits.js');
          const known = [...locationList,riftWater].flatMap(w => fishAt(w.id).map(f => ({...f,location:w.id})));
          const illustrated = known.filter(f => fishPortrait(f));
          const paths = illustrated.map(f => fishPortrait(f));
          await Promise.all([...new Set(paths)].map(name => {
            const img = new Image(); img.src = './assets/fish/'+name+'.webp'; return img.decode();
          }));
          // Select a real unillustrated species dynamically as artwork coverage grows.
          const unillustrated = known.find(f => !fishPortrait(f)) ?? null;
          const closeName = unillustrated ?? {name:'ปลาที่ไม่อยู่ในสมุด',rarity:'common',location:'lava'};
          const river = known.filter(f => f.location === 'river');
          const riverPaths = river.map(f => fishPortrait(f));
          const sea = known.filter(f => f.location === 'sea');
          const seaPaths = sea.map(f => fishPortrait(f));
          const deepseaPaths = known.filter(f => f.location === 'deepsea').map(f => fishPortrait(f));
          const skyrealmPaths = known.filter(f => f.location === 'skyrealm').map(f => fishPortrait(f));
          const lavaPaths = known.filter(f => f.location === 'lava').map(f => fishPortrait(f));
          const candylandPaths = known.filter(f => f.location === 'candyland').map(f => fishPortrait(f));
          const ancientseaPaths = known.filter(f => f.location === 'ancientsea').map(f => fishPortrait(f));
          return { count:illustrated.length, distinct:new Set(paths).size,
            riverCount:riverPaths.length, riverVersioned:riverPaths.every(p => /^river-\d+-[0-9a-f]{12}$/.test(p)),
            seaCount:seaPaths.length, seaVersioned:seaPaths.every(p => /^sea-\d+-[0-9a-f]{12}$/.test(p)),
            deepseaCount:deepseaPaths.length, deepseaVersioned:deepseaPaths.every(p => /^deepsea-\d+-[0-9a-f]{12}$/.test(p)),
            deepseaLegacy:fishPortrait({name:'ปลาหัวใส'}), deepseaExact:fishPortrait({name:'ปลาหัวใส',location:'deepsea'}),
            deepseaWrong:fishArt({name:'ปลาหัวใส',location:'sea'}),
            skyrealmCount:skyrealmPaths.length, skyrealmVersioned:skyrealmPaths.every(p => /^skyrealm-\d+-[0-9a-f]{12}$/.test(p)),
            skyrealmLegacy:fishPortrait({name:'ปลาปีกลม'}), skyrealmExact:fishPortrait({name:'ปลาปีกลม',location:'skyrealm'}),
            skyrealmWrong:fishArt({name:'ปลาปีกลม',location:'sea'}),
            lavaCount:lavaPaths.length, lavaVersioned:lavaPaths.every(p => /^lava-\d+-[0-9a-f]{12}$/.test(p)),
            lavaLegacy:fishPortrait({name:'ปลาหินลาวา'}), lavaExact:fishPortrait({name:'ปลาหินลาวา',location:'lava'}),
            lavaWrong:fishArt({name:'ปลาหินลาวา',location:'sea'}),
            unillustrated: unillustrated && {name:unillustrated.name, rarity:unillustrated.rarity, location:unillustrated.location, weight:unillustrated.minWeight},
            candylandCount:candylandPaths.length, candylandVersioned:candylandPaths.every(p => /^candyland-\d+-[0-9a-f]{12}$/.test(p)),
            candylandLegacy:fishPortrait({name:'ปลาเยลลี่'}), candylandExact:fishPortrait({name:'ปลาเยลลี่',location:'candyland'}),
            candylandWrong:fishArt({name:'ปลาเยลลี่',location:'sea'}),
            ancientseaCount:ancientseaPaths.length, ancientseaVersioned:ancientseaPaths.every(p => /^ancientsea-\d+-[0-9a-f]{12}$/.test(p)),
            ancientseaLegacy:fishPortrait({name:"ปลาฟอสซิลหางพัด"}), ancientseaExact:fishPortrait({name:"ปลาฟอสซิลหางพัด",location:'ancientsea'}),
            ancientseaWrong:fishArt({name:"ปลาฟอสซิลหางพัด",location:'sea'}),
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
        self.assertEqual(result["riverCount"], 46)
        self.assertTrue(result["riverVersioned"])
        self.assertEqual(result["seaCount"], 46)
        self.assertTrue(result["seaVersioned"])
        self.assertEqual(result["deepseaCount"], 46)
        self.assertTrue(result["deepseaVersioned"])
        self.assertEqual(result["skyrealmCount"], 45)
        self.assertTrue(result["skyrealmVersioned"])
        self.assertEqual(result["lavaCount"], 46)
        self.assertTrue(result["lavaVersioned"])
        self.assertEqual(result["candylandCount"], 45)
        self.assertTrue(result["candylandVersioned"])
        self.assertRegex(result["candylandExact"], r"^candyland-227-[0-9a-f]{12}$")
        self.assertEqual(result["candylandLegacy"], result["candylandExact"])
        self.assertEqual(result["candylandWrong"], "")
        self.assertEqual(result["ancientseaCount"], 45)
        self.assertTrue(result["ancientseaVersioned"])
        self.assertRegex(result["ancientseaExact"], r"^ancientsea-342-[0-9a-f]{12}$")
        self.assertEqual(result["ancientseaLegacy"], result["ancientseaExact"])
        self.assertEqual(result["ancientseaWrong"], "")
        self.assertRegex(result["lavaExact"], r"^lava-152-[0-9a-f]{12}$")
        self.assertEqual(result["lavaLegacy"], result["lavaExact"])
        self.assertEqual(result["lavaWrong"], "")
        self.assertRegex(result["skyrealmExact"], r"^skyrealm-458-[0-9a-f]{12}$")
        self.assertEqual(result["skyrealmLegacy"], result["skyrealmExact"])
        self.assertEqual(result["skyrealmWrong"], "")
        self.assertRegex(result["deepseaExact"], r"^deepsea-305-[0-9a-f]{12}$")
        self.assertEqual(result["deepseaLegacy"], result["deepseaExact"])
        self.assertEqual(result["deepseaWrong"], "")
        self.assertRegex(result["exact"], r"^river-1-[0-9a-f]{12}$")
        self.assertEqual(result["old"], result["exact"])
        fixture = result["unillustrated"]
        if fixture is not None:
            self.page.evaluate("""fixture => {
              const data = JSON.parse(localStorage.gameData);
              data.inventory.push({...fixture, id:'unillustrated-test', status:'ธรรมดา'});
              localStorage.setItem('gameData', JSON.stringify(data));
            }""", fixture)
            self.page.reload()
            self.page.locator("#search").fill(fixture["name"])
            unknown = self.page.locator('[data-species="' + fixture["name"] + '"]')
            expect(unknown).to_be_visible()
            expect(unknown.locator("img")).to_have_count(0)
            unknown.click()
            expect(self.page.locator("#dialogBody img.fish-art")).to_have_count(0)

    def test_season_is_a_bookmarkable_page_with_saved_local_scores(self):
        self.page.evaluate("""async () => {
          const {seasonId} = await import('./js/rank-season.js');
          const data = JSON.parse(localStorage.gameData);
          data.season = {id:seasonId(Date.now()),rp:240,landed:40,rare:0,epic:0,
            species:['ปลากระดี่'],reachedAt:Date.now()};
          localStorage.setItem('gameData',JSON.stringify(data));
        }""")
        self.page.goto(self.url + "tournament.html")
        expect(self.page.locator("#tourPoints")).to_have_text("240")
        expect(self.page.locator("#tourButton")).to_have_attribute("aria-current","page")
        self.page.locator("#standingTab").click()
        expect(self.page.locator("#tourSummary")).to_contain_text("คะแนนเฉพาะเครื่อง")
        expect(self.page.locator(".standing.self")).to_contain_text("240")
        self.page.locator("#challengeTab").click()
        self.page.locator(".challenge-card").first.click()
        expect(self.page.locator("dialog[open]")).to_contain_text("รางวัล")
        self.page.keyboard.press("Escape")
        self.page.reload()
        expect(self.page.locator("#tourClock")).to_be_visible()
        expect(self.page.locator("#tourPoints")).to_have_text("240")
