"""CSS-driven Cast Club selectors, dialogs, sliders and their keyboard behavior."""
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


class StyledControls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(QuietFiles, directory=str(ROOT))
        )
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.playwright = sync_playwright().start()
        engine = os.getenv("BROWSER_ENGINE", "chromium")
        binary = os.getenv("CHROMIUM_EXECUTABLE") if engine == "chromium" else None
        cls.browser = getattr(cls.playwright, engine).launch(executable_path=binary)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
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

    def trigger(self, select_id):
        native = self.page.locator("#" + select_id)
        button = self.page.locator("#" + select_id + " + .club-select-trigger")
        expect(button).to_be_visible()
        expect(native).to_have_attribute("data-club-native", "true")
        self.assertEqual(button.get_attribute("role"), "combobox")
        self.assertEqual(
            native.evaluate("(el) => getComputedStyle(el).pointerEvents"), "none"
        )
        return native, button

    def choose(self, select_id, option, value):
        native, trigger = self.trigger(select_id)
        trigger.click()
        expect(trigger).to_have_attribute("aria-expanded", "true")
        expect(self.page.locator(".club-select-menu")).to_be_visible()
        self.page.get_by_role("option", name=option, exact=True).click()
        expect(native).to_have_value(value)
        expect(trigger).to_contain_text(option)
        expect(trigger).to_have_attribute("aria-expanded", "false")
        self.assertEqual(self.page.locator(".club-select-menu").count(), 0)

    def test_storage_museum_and_guide_use_game_menus(self):
        self.page.locator('nav a[href="#storage"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "storage")
        self.choose("rarityFilter", "หายาก", "rare")
        self.page.locator('nav a[href="#museum"]').click()
        expect(self.page.locator("body")).to_have_attribute("data-page", "museum")
        self.choose("sort", "ชื่อปลา", "name")
        self.choose("rarityFilter", "ธรรมดา", "common")
        self.page.locator('nav a[href="#game"]').click()
        self.page.locator("#guideButton").click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.choose("guideRarity", "จักรวาล", "cosmic")
        self.assertEqual(self.page.locator("#clubDialog").count(), 1)
        # The visual menu must be above the modal, with no native iOS popup.
        select, trigger = self.trigger("guideRarity")
        trigger.click()
        expect(self.page.locator(".club-select-menu")).to_be_visible()
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.locator(".club-select-menu").count(), 0)
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()

    def test_keyboard_and_profile_preferences_keep_native_values_in_sync(self):
        self.page.locator("#profileButton").click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        toggle = self.page.locator("#settingSound")
        self.assertEqual(toggle.evaluate("(el) => getComputedStyle(el).appearance"), "none")
        before = toggle.is_checked()
        toggle.click()
        self.assertNotEqual(toggle.is_checked(), before)
        # A CSS-drawn track and thumb replace the system range widget.
        slider = self.page.locator("#settingVolume")
        self.assertEqual(slider.evaluate("(el) => getComputedStyle(el).appearance"), "none")
        native, trigger = self.trigger("settingMotion")
        trigger.focus()
        self.page.keyboard.press("Enter")
        expect(trigger).to_have_attribute("aria-expanded", "true")
        self.page.keyboard.press("End")
        self.page.keyboard.press("Enter")
        expect(native).to_have_value("low")
        expect(self.page.locator("html")).to_have_attribute("data-motion", "low")
        self.assertEqual(self.page.evaluate("localStorage.getItem('graphicsMode')"), "low")
        trigger.click()
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#clubDialog")).to_be_visible()
        self.assertEqual(self.page.locator(".club-select-menu").count(), 0)
        # Closing the actual dialog remains a styled in-game X button.
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()

    def test_menus_fit_viewport_and_modal_without_scrolling_page(self):
        for width, height in [(320, 568), (390, 720), (820, 680), (1180, 690)]:
            with self.subTest(viewport=(width, height)):
                self.page.set_viewport_size({"width": width, "height": height})
                self.page.locator("#guideButton").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
                trigger = self.trigger("guideRarity")[1]
                trigger.click()
                metrics = self.page.evaluate("""() => {
                  const menu = document.querySelector('.club-select-menu');
                  const dialog = document.querySelector('#clubDialog');
                  const r = menu.getBoundingClientRect();
                  const d = dialog.getBoundingClientRect();
                  return {
                    menu: {left:r.left, top:r.top, right:r.right, bottom:r.bottom},
                    dialog: {left:d.left, top:d.top, right:d.right, bottom:d.bottom},
                    scrollY:window.scrollY, maxHeight:getComputedStyle(menu).maxHeight,
                    menuParent:menu.parentElement === dialog
                  };
                }""")
                self.assertTrue(metrics["menuParent"])
                self.assertGreaterEqual(metrics["menu"]["left"], metrics["dialog"]["left"] - 2)
                self.assertLessEqual(metrics["menu"]["right"], metrics["dialog"]["right"] + 2)
                self.assertGreaterEqual(metrics["menu"]["top"], metrics["dialog"]["top"] - 2)
                self.assertLessEqual(metrics["menu"]["bottom"], metrics["dialog"]["bottom"] + 2)
                self.assertEqual(metrics["scrollY"], 0)
                self.page.locator("#dialogClose").click()
                expect(self.page.locator("#clubDialog")).not_to_be_visible()
                self.page.locator('nav a[href="#storage"]').click()
                expect(self.page.locator("body")).to_have_attribute("data-page", "storage")
                trigger = self.trigger("rarityFilter")[1]
                trigger.click()
                bounds = self.page.locator(".club-select-menu").bounding_box()
                self.assertGreaterEqual(bounds["x"], -1)
                self.assertGreaterEqual(bounds["y"], -1)
                self.assertLessEqual(bounds["x"] + bounds["width"], width + 1)
                self.assertLessEqual(bounds["y"] + bounds["height"], height + 1)
                self.page.keyboard.press("Escape")
                self.page.locator('nav a[href="#game"]').click()

    def test_dynamic_filter_options_and_modal_recreation(self):
        # Profile dialog is reconstructed each time, so a new native select
        # must be upgraded without duplicate menu layers or event handlers.
        for _ in range(3):
            self.page.locator("#profileButton").click()
            native, button = self.trigger("settingMotion")
            self.assertEqual(self.page.locator("#clubDialog .club-select-trigger").count(), 1)
            button.click()
            self.assertEqual(self.page.get_by_role("listbox").count(), 1)
            self.page.locator("#dialogClose").click()
            self.assertEqual(self.page.get_by_role("listbox").count(), 0)
            expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator("#guideButton").click()
        self.choose("guideRarity", "ตำนาน", "legendary")
        self.page.locator("#guideSearch").fill("ปลา")
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()


if __name__ == "__main__":
    unittest.main()
