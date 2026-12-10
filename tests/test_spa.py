"""Regression tests for persistent Cast Club single-page navigation."""
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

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
        self.context = self.browser.new_context()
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
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling", timeout=15000)
        self.page.locator('nav a[href="#storage"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "storage")
        self.page.locator("#search").fill("ปลากระดี่")
        self.page.locator('nav a[href="#museum"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "museum")
        self.page.locator('nav a[href="#storage"]').click()
        expect(self.page.locator("#search")).to_have_value("ปลากระดี่")
        self.page.locator('nav a[href="#game"]').click()
        expect(self.page.locator("#waterName")).to_have_text("ลาวา")
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        self.assertEqual(
            self.page.evaluate("document.querySelectorAll('#clubHeader').length"), 1
        )

    def test_legacy_bookmarks_redirect_to_the_same_shell(self):
        for route in ["storage", "museum", "tournament"]:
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

    def test_dialog_navigation_closes_without_recreating_the_header(self):
        self.open_game()
        self.page.locator('nav a[href="#tournament"]').click()
        expect(self.page.locator(".challenge-card").first).to_be_visible()
        self.page.locator(".challenge-card").first.click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.page.locator('#dialogBody a[href="#game"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "game")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        expect(self.page.locator("#actionButton")).to_be_enabled()


if __name__ == "__main__":
    unittest.main()
