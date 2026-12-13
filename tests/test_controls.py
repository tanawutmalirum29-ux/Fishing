"""CSS-driven Cast Club selectors, dialogs, sliders and their keyboard behavior."""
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
        self.context = guest_context(self.browser, self.url)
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
                self.page.locator(".club-select-menu [data-dismiss]").click()
                expect(self.page.locator("#clubDialog")).to_be_visible()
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

    def test_river_guide_and_gear_follow_progression(self):
        page = self.page
        page.set_viewport_size({"width":1280,"height":742})
        page.locator("#guideButton").click()
        cards = page.locator("#bookGrid [data-species]")
        expect(cards).to_have_count(46)
        species = cards.evaluate_all("(cards) => cards.map(c => c.dataset.species)")
        self.assertLess(species.index("ปลาคาร์ปปีกหยก"), species.index("ปลาปักเป้าธารา"))
        self.assertTrue(cards.last.evaluate("c => c.closest('.fish-card').classList.contains('cosmic')"))
        page.locator("#guideRarity").select_option("rare")
        expect(page.locator('#bookGrid [data-species="ปลาคาร์ปปีกหยก"]')).to_have_count(1)
        page.locator("#dialogClose").click()
        page.locator('nav a[href="#shop"]').click()
        rods = page.locator("#shopGrid [data-product]")
        expect(rods).to_have_count(14)
        ids = rods.evaluate_all("(cards) => cards.map(c => c.dataset.product)")
        self.assertEqual(ids[:6], ["bamboo","jade","fiber","carbon","hunter","phoenix"])
        self.assertEqual(ids[-1], "cosmic")
        page.locator("#tryLoadout").click()
        page.locator('[data-fit-art="rod"]').click()
        options = page.locator('.club-select-menu [data-value]')
        expect(options).to_have_count(14)
        self.assertEqual(options.evaluate_all("(cards) => cards.map(c => c.dataset.value)"),ids)

    def test_fitting_cards_preview_without_spending_and_restore_focus(self):
        page = self.page
        page.set_viewport_size({"width":568,"height":320})
        page.locator("#dockOdds").click()
        outer = page.locator("#clubDialog")
        menu = page.locator(".club-select-menu")
        page.locator('[data-fit-art="rod"]').click()
        expect(menu).to_be_visible()
        expect(menu.get_by_role("option")).to_have_count(14)
        expect(menu.locator('[aria-selected="true"] img')).to_have_attribute("src", "./assets/tackle/rod-bamboo.webp")
        expect(menu.locator('[data-value="jade"]')).to_contain_text("3,500 G")
        jade = menu.locator('[data-value="jade"]')
        expect(jade).to_be_in_viewport()
        page.locator(".choice-heading [data-next]").click()
        expect(menu.locator('[data-value="cosmic"]')).to_be_in_viewport()
        page.locator(".choice-heading [data-prev]").click()
        expect(jade).to_be_in_viewport()
        jade.locator("img").click()
        expect(menu).to_have_count(0)
        expect(outer).to_be_visible()
        expect(page.locator('[data-fit="rod"] + button')).to_be_focused()
        for slot, value, art in [
            ('[data-fit="lure"]', 'dragonfly', 'lure-dragonfly.webp'),
            ('[data-fit="mod"]', 'cushion', 'mod-cushion.webp'),
            ('#fitWater', 'skyrealm', 'skyrealm.webp'),
        ]:
            trigger = page.locator(slot + ' + button')
            trigger.click()
            card = menu.locator('[data-value="' + value + '"]')
            self.assertTrue(card.locator("img").get_attribute("src").endswith(art))
            card.click()
            expect(page.locator(slot)).to_have_value(value)
            expect(menu).to_have_count(0)
        expect(page.locator("#wearSet")).to_have_attribute("data-cost", "7200")
        expect(page.locator(".battle-stats")).to_contain_text("38.4%")
        page.locator("#fitBuff + button").click()
        expect(menu.locator(".choice-art")).to_have_count(4)
        page.keyboard.press("End")
        page.keyboard.press("Enter")
        expect(page.locator("#fitBuff")).to_have_value("3")
        page.locator('[data-fit="rod"] + button').click()
        expect(menu.locator('[aria-selected="true"]')).to_have_attribute("data-value","jade")
        page.keyboard.press("Escape")
        expect(menu).to_have_count(0)
        expect(outer).to_be_visible()
        page.locator("#dialogClose").click()
        expect(page.locator("#dockRod")).to_have_text("ไม้ไผ่")

    def test_image_choices_fit_each_screen_and_rotate_while_open(self):
        page = self.page
        page.locator("#dockOdds").click()
        page.locator('[data-fit="lure"] + button').click()
        menu = page.locator(".club-select-menu")
        expect(menu.get_by_role("option")).to_have_count(15)
        page.evaluate("""() => Promise.all([...document.querySelectorAll('.choice-art img')].map(i=>i.decode()))""")
        for w,h in [(280,653),(320,480),(390,844),(568,320),(820,680),(1280,742)]:
            with self.subTest(viewport=(w,h)):
                page.set_viewport_size({"width":w,"height":h})
                self.assertTrue(menu.evaluate("""async menu => {
                    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                    const b = menu.getBoundingClientRect(), grid = menu.querySelector('.choice-grid');
                    return b.left>=0 && b.top>=0 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1 &&
                        menu.scrollHeight<=menu.clientHeight+1 && grid.scrollHeight<=grid.clientHeight+1 &&
                        [...grid.children].every(card=>card.querySelector('img').clientHeight>=24 &&
                        card.scrollWidth<=card.clientWidth+2 && card.scrollHeight<=card.clientHeight+2);
                }"""))
        page.locator(".club-select-menu [data-dismiss]").click()
        expect(page.locator('[data-fit="lure"]')).to_have_value("wood")
        expect(page.locator("#clubDialog")).to_be_visible()

    def test_dynamic_filter_options_and_modal_recreation(self):
        # Profile dialog is reconstructed each time, so a new native select
        # must be upgraded without duplicate menu layers or event handlers.
        for _ in range(3):
            self.page.locator("#profileButton").click()
            native, button = self.trigger("settingMotion")
            self.assertEqual(self.page.locator("#clubDialog .club-select-trigger").count(), 1)
            button.click()
            self.assertEqual(self.page.get_by_role("listbox").count(), 1)
            self.page.locator(".club-select-menu [data-dismiss]").click()
            self.assertEqual(self.page.get_by_role("listbox").count(), 0)
            self.page.locator("#dialogClose").click()
            expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator("#guideButton").click()
        self.choose("guideRarity", "ตำนาน", "legendary")
        self.page.locator("#guideSearch").fill("ปลา")
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()


if __name__ == "__main__":
    unittest.main()
