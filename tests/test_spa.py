"""Regression tests for persistent Cast Club single-page navigation."""
import json
import os
import threading
import unittest
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from player_context import guest_context

ROOT = Path(__file__).resolve().parents[1]


class StaticGame(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class SinglePageNavigation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(StaticGame, directory=str(ROOT))
        )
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
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def open_game(self):
        self.page.goto(self.url + "index.html")
        expect(self.page.locator("#actionButton")).to_be_enabled()

    def assert_one_document(self):
        state = self.page.evaluate("""() => {
            const ids = [...document.querySelectorAll('[id]')].map(node => node.id);
            return {
              sameHeader: window.__testHeader === document.getElementById('clubHeader'),
              sameWallet: window.__testWallet === document.getElementById('walletAmount'),
              sameScene: window.__testScene === document.getElementById('scene'),
              sameDocument: window.__testDocument === document,
              singleHeader: document.querySelectorAll('#clubHeader').length,
              duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
              navigationEntries: performance.getEntriesByType('navigation').length,
              scrollY: scrollY
            };
        }""")
        self.assertTrue(state["sameHeader"])
        self.assertTrue(state["sameWallet"])
        self.assertTrue(state["sameScene"])
        self.assertTrue(state["sameDocument"])
        self.assertEqual(state["singleHeader"], 1)
        self.assertEqual(state["duplicateIds"], [])
        self.assertEqual(state["navigationEntries"], 1)
        self.assertEqual(state["scrollY"], 0)

    def test_touch_guards_before_modules_or_stylesheets_load(self):
        page = self.page
        delayed = []
        loading = True

        def hold(route):
            if loading:
                delayed.append(route)
            else:
                route.continue_()

        page.route("**/*.css", hold)
        page.route("**/js/spa.js", hold)
        page.goto(self.url, wait_until="commit")
        page.wait_for_function("document.querySelector('#scene') !== null")
        self.assertTrue(delayed)
        self.assertEqual(page.locator("#clubHeader").inner_html(), "")
        self.assertIn("maximum-scale=1", page.locator('meta[name="viewport"]').get_attribute("content"))
        check = """() => {
          const scene = document.querySelector('#scene');
          const blocked = (type, props = {}) => {
            const event = Object.assign(new Event(type, {bubbles:true,cancelable:true}), props);
            return !scene.dispatchEvent(event);
          };
          return getComputedStyle(scene).getPropertyValue(CSS.supports("user-select: none") ? "user-select" : "-webkit-user-select") === 'none' &&
            ['contextmenu','copy','selectstart','dragstart','gesturestart','gesturechange','dblclick']
              .every(type => blocked(type)) &&
            blocked('touchmove', {touches:[{},{}]}) && !blocked('touchmove', {touches:[{}]}) &&
            blocked('wheel', {ctrlKey:true}) && !blocked('wheel') &&
            blocked('keydown', {key:'+',metaKey:true}) && !blocked('keydown', {key:'0',ctrlKey:true});
        }"""
        self.assertTrue(page.evaluate(check))
        loading = False
        for request in delayed:
            request.continue_()
        expect(page.locator("#clubHeader nav")).to_be_visible()
        self.assertTrue(page.evaluate(check))

    def test_navigation_preserves_header_wallet_sound_and_browser_history(self):
        self.open_game()
        self.page.evaluate("""() => {
            window.__testHeader = document.getElementById('clubHeader');
            window.__testWallet = document.getElementById('walletAmount');
            window.__testScene = document.getElementById('scene');
            window.__testDocument = document;
        }""")
        self.page.locator("#audioButton").click()
        expect(self.page.locator("#audioButton")).to_have_attribute("aria-pressed", "false")
        routes = [
            ("shop", "#shopGrid"),
            ("bag", "#bagGrid"),
            ("storage", "#collectionGrid"),
            ("museum", "#collectionGrid"),
            ("tournament", "#tourClock"),
            ("game", "#actionButton")
        ]
        for name, selector in routes:
            with self.subTest(route=name):
                self.page.locator(f'#clubHeader nav a[href="#{name}"]').click()
                expect(self.page.locator("body")).to_have_attribute("data-page", name)
                expect(self.page.locator(selector)).to_be_visible()
                expect(self.page.locator(f'#clubHeader nav a[href="#{name}"]')).to_have_attribute("aria-current", "page")
                expect(self.page.locator("#audioButton")).to_have_attribute("aria-pressed", "false")
                self.assert_one_document()

        self.page.go_back()
        expect(self.page.locator("body")).to_have_attribute("data-page", "tournament")
        self.assert_one_document()
        self.page.go_back()
        expect(self.page.locator("body")).to_have_attribute("data-page", "museum")
        self.assert_one_document()
        self.page.go_forward()
        expect(self.page.locator("body")).to_have_attribute("data-page", "tournament")
        self.assert_one_document()

    def test_caches_filter_and_fishing_state_between_views(self):
        self.open_game()
        self.page.locator("#locationButton").click()
        self.page.locator('[data-water="lava"]').click()
        expect(self.page.locator("#waterName")).to_have_text("ลาวา")
        self.page.locator('nav a[href="#storage"]').click()
        self.page.locator("#search").fill("ปลากระดี่")
        self.page.locator('nav a[href="#museum"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "museum")
        self.page.locator('nav a[href="#storage"]').click()
        expect(self.page.locator("#search")).to_have_value("ปลากระดี่")
        self.page.locator('nav a[href="#game"]').click()
        # hashchange is asynchronous. Do not freeze the clock or force-click
        # the retained, hidden fishing screen before the route has mounted.
        expect(self.page.locator("body")).to_have_attribute("data-page", "game")
        expect(self.page.locator("#actionButton")).to_be_visible()
        expect(self.page.locator("#actionButton")).to_be_enabled()
        # Drive the cast clock explicitly so slow CI cannot reach the bite
        # before the navigation and filter assertions run.
        start = datetime.now(timezone.utc)
        self.page.clock.install(time=start)
        self.page.clock.pause_at(start + timedelta(seconds=5))
        self.page.locator("#actionButton").click(force=True)
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "casting")
        self.page.locator('nav a[href="#storage"]').click(force=True)
        self.page.clock.run_for(32)
        expect(self.page.locator("body")).to_have_attribute("data-page", "storage")
        expect(self.page.locator("#search")).to_have_value("ปลากระดี่")
        self.page.clock.run_for(1700)
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling", timeout=15000)
        expect(self.page.locator("body")).to_have_attribute("data-page", "game")
        expect(self.page.locator("#waterName")).to_have_text("ลาวา")
        expect(self.page.locator("#clubHeader")).to_have_attribute("inert", "")
        self.assertEqual(
            self.page.evaluate("document.querySelectorAll('#clubHeader').length"), 1
        )

    def test_deployed_update_waits_for_active_cast_and_preserves_save(self):
        page = self.page
        current, latest = "a" * 64, "b" * 64
        deployed = {"version": current}
        shell = (ROOT / "index.html").read_text(encoding="utf-8")

        def serve_shell(route):
            route.fulfill(status=200, content_type="text/html; charset=utf-8",
                          body=shell.replace('name="game-build" content="dev"',
                                             'name="game-build" content="' + deployed["version"] + '"'))

        def serve_version(route):
            route.fulfill(status=200, content_type="application/json",
                          headers={"Cache-Control": "no-store"}, body=json.dumps(deployed))

        page.route("**/index.html*", serve_shell)
        page.route("**/version.json", serve_version)
        # The battle advances by capped animation frames. Drive those frames
        # explicitly so a slow WebKit runner cannot stretch the fight past the
        # navigation timeout or bite before the bag has opened.
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(seconds=5))
        with page.expect_response("**/version.json"):
            self.open_game()
        self.assertEqual(page.locator('meta[name="game-build"]').get_attribute("content"), current)
        before = page.evaluate("JSON.parse(localStorage.getItem('gameData')).tackle.bait")
        page.locator("#actionButton").click(force=True)
        expect(page.locator("#scene")).to_have_attribute("data-state", "casting")
        page.locator('nav a[href="#bag"]').click(force=True)
        page.clock.run_for(32)
        expect(page.locator("body")).to_have_attribute("data-page", "bag")
        page.clock.run_for(1700)
        expect(page.locator("#scene")).to_have_attribute("data-state", "reeling", timeout=15000)
        deployed["version"] = latest
        with page.expect_response("**/version.json"):
            page.evaluate("window.dispatchEvent(new Event('focus'))")
        # A bite returns the player from the bag to the dock; the known update
        # must wait until the live fish is resolved.
        expect(page.locator("body")).to_have_attribute("data-page", "game")
        expect(page.locator("body")).to_have_attribute("data-fishing-locked", "")
        self.assertEqual(page.locator('meta[name="game-build"]').get_attribute("content"), current)
        # Let the line go slack. Resolve and persist the escape before
        # resuming real time for the idle interval and document navigation.
        for _ in range(12):
            if page.locator("#scene").get_attribute("data-state") != "reeling":
                break
            page.clock.run_for(500)
        expect(page.locator("#scene")).to_have_attribute("data-state", "escaped")
        self.assertEqual(page.locator('meta[name="game-build"]').get_attribute("content"), current)
        page.clock.resume()
        page.wait_for_url("**/index.html?build=" + latest + "#game", timeout=15000)
        expect(page.locator('meta[name="game-build"]')).to_have_attribute("content", latest)
        expect(page.locator("#actionButton")).to_be_enabled()
        self.assertEqual(page.evaluate("JSON.parse(localStorage.getItem('gameData')).tackle.bait"), before - 1)
        self.assertEqual(page.evaluate("JSON.parse(localStorage.getItem('gameData')).totalCasts.value"), 0)

    def test_legacy_bookmarks_redirect_to_the_same_shell(self):
        for route in ["shop", "storage", "museum", "tournament"]:
            with self.subTest(route=route):
                self.page.goto(self.url + route + ".html")
                expect(self.page.locator("body")).to_have_attribute("data-page", route)
                self.assertTrue(self.page.url.endswith("index.html#" + route))
                self.assertEqual(
                    self.page.locator('script[type="module"]').count(), 1,
                    "The SPA must have one module entrypoint"
                )
                self.page.reload()
                expect(self.page.locator("body")).to_have_attribute("data-page", route)

    def test_nonempty_collections_and_quests_survive_rapid_revisits(self):
        # A cached SPA screen can be removed before its first async render
        # completes. The screenshot regression had five fish in the summary
        # while the card grid was empty, plus seven hidden challenge cards.
        fish = [
            {"id": f"cached-{i}", "name": ["ปลากระดี่", "ปลากราย", "ปลาปักเป้าธารา", "ปลานิล", "ปลาเทวดาแม่น้ำ"][i],
             "rarity": ["common", "rare", "epic"][i % 3],
             "location": "river", "weight": 2 + i, "status": "ธรรมดา"}
            for i in range(5)
        ]
        self.context.add_init_script("""(() => { const saved = %s;
          if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
          if (localStorage.getItem('spa.five-seeded')) return;
          localStorage.setItem('gameData', JSON.stringify({
            money:1000, inventory:saved, museum:Object.fromEntries(
              saved.map(f => [f.name, {count:1, heaviest:f.weight}])
            )
          }));
          localStorage.setItem('spa.five-seeded','1');
        })()""" % json.dumps(fish, ensure_ascii=False))
        self.page.goto(self.url + "index.html#storage")
        expect(self.page.locator("#collectionCount")).to_contain_text("5")
        expect(self.page.locator("#collectionGrid .fish-card").first).to_be_visible()
        expect(self.page.locator("#collectionGrid .fish-card")).to_have_count(5)
        icon_href = self.page.locator('link[rel="icon"][type="image/png"]').get_attribute("href")
        self.assertTrue(icon_href.startswith("./favicon-32.png"))

        for _ in range(7):
            for route, grid, card_selector in [
                ("museum", "#collectionGrid", ".fish-card"),
                ("tournament", "#tourGrid", ".challenge-card"),
                ("storage", "#collectionGrid", ".fish-card"),
            ]:
                self.page.locator(f'#clubHeader nav a[href="#{route}"]').click()
                expect(self.page.locator("body")).to_have_attribute("data-page", route)
                if route == "tournament":
                    self.page.locator("#challengeTab").click()
                expect(self.page.locator(f"{grid} {card_selector}").first).to_be_visible(timeout=5000)
                expect(self.page.locator(grid)).to_have_class(__import__("re").compile("horizontal-grid"))
                expect(self.page.locator("#tourPager, #collectionPager")).to_have_count(0)
                if route != "tournament":
                    expect(self.page.locator(f"{grid} {card_selector}")).to_have_count(5)
                self.assertEqual(self.page.evaluate("document.querySelectorAll('#clubHeader').length"), 1)
        self.assertEqual(self.page.evaluate("performance.getEntriesByType('navigation').length"), 1)

    def test_favicon_loads_on_every_route_and_after_history_navigation(self):
        self.open_game()
        links = self.page.locator('head link[rel="icon"]')
        self.assertEqual(links.count(), 2)
        self.assertEqual(self.page.locator('link[rel="apple-touch-icon"]').count(), 1)
        for route in ["storage", "museum", "tournament", "game"]:
            self.page.locator(f'#clubHeader nav a[href="#{route}"]').click()
            expect(self.page.locator("body")).to_have_attribute("data-page", route)
            result = self.page.evaluate("""async () => {
              const png = document.querySelector('link[rel="icon"][type="image/png"]');
              const ico = document.querySelector('link[rel="icon"][type="image/x-icon"]');
              const apple = document.querySelector('link[rel="apple-touch-icon"]');
              const responses = await Promise.all([png, ico, apple].map(link => fetch(link.href)));
              return responses.map(r => ({status:r.status,type:r.headers.get('content-type')}));
            }""")
            self.assertEqual([r["status"] for r in result], [200, 200, 200])
            self.assertTrue(result[0]["type"].startswith("image/png"))
            self.assertTrue(result[1]["type"].startswith(("image/x-icon", "image/vnd.microsoft.icon")))
            self.assertTrue(result[2]["type"].startswith("image/png"))

    def test_dialog_navigation_closes_without_recreating_the_header(self):
        self.open_game()
        self.page.locator('nav a[href="#tournament"]').click()
        self.page.locator("#challengeTab").click()
        expect(self.page.locator(".challenge-card").first).to_be_visible()
        self.page.locator(".challenge-card").first.click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.page.locator('#dialogBody a[href="#game"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "game")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        expect(self.page.locator("#actionButton")).to_be_enabled()


if __name__ == "__main__":
    unittest.main()
