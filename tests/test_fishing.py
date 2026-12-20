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

from play_battle import land_fish


ROOT = Path(__file__).resolve().parents[1]
FIRST_CATCH_GOLD = {"common": 25, "rare": 50, "epic": 150, "legendary": 500,
                    "mythical": 1500, "secret": 5000, "cosmic": 15000}


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class FishingFlows(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(StaticFiles, directory=str(ROOT))
        )
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_EXECUTABLE") or None
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = guest_context(self.browser, self.url, timezone_id="UTC")
        self.errors = []
        self.context.on("page", lambda p: p.on("pageerror", lambda e: self.errors.append(str(e))))
        self.page = self.context.new_page()
        self.page.clock.set_fixed_time(datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc))

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def seed(self, values):
        # Fixtures run once per origin so navigating or opening a second tab exercises real saves.
        self.context.add_init_script(
            """(() => {
              // An empty new tab starts at about:blank, which has no storage access.
              if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
              if (localStorage.getItem('test.seed')) return;
              for (const [key, value] of Object.entries(%s)) {
                localStorage.setItem(key, JSON.stringify(value));
              }
              localStorage.setItem('test.seed', '1');
            })()""" % json.dumps(values, ensure_ascii=False)
        )

    def home(self):
        self.page.goto(self.url)
        expect(self.page.locator("#actionButton")).to_be_enabled()

    def saved(self):
        return self.page.evaluate("JSON.parse(localStorage.getItem('gameData'))")

    def land_fish(self):
        land_fish(self.page)

    def test_mobile_pin_to_hunt_and_buy_the_cheapest_set(self):
        self.seed({"gameData": {"pinnedFish": "ปลาฉลามน้ำจืด", "money": 9000}})
        page = self.page
        page.set_viewport_size({"width": 375, "height": 667})
        self.home()
        page.locator("#quickPin").click()
        page.locator("#targetPlan").click()
        expect(page.locator('[data-plan="highest"]')).to_be_visible()
        page.locator('[data-plan="cheapest"]').click()
        self.assertEqual(self.saved()["money"], 9000)
        page.locator("#wearSet").click()
        expect(page.locator("#hunt")).to_be_visible()
        self.assertEqual(self.saved()["tackle"]["rod"], "jade")
        self.assertEqual(self.saved()["money"], 5500)
        page.locator("#dialogClose").click()
        page.set_viewport_size({"width": 844, "height": 390})
        page.locator("#quickPin").click()
        page.locator("#targetPlan").click()
        expect(page.locator('[data-plan="owned"]')).to_be_visible()

    def test_island_check_in_legacy_fish_skin_purchase_and_rainbow(self):
        fish = {"id": "kept", "name": "ปลานิล", "location": "river", "rarity": "common",
                "weight": 4, "status": "สายรุ้ง"}
        self.seed({"gameData": {"money": 30000, "inventory": [fish],
                                "museum": {"ปลานิล": {"count": 1, "heaviest": 4}}}})
        page = self.page
        page.set_viewport_size({"width": 360, "height": 640})
        self.home()
        page.locator("#islandButton").click()
        page.locator(".island-tabs [data-tab=rewards]").click()
        daily = page.locator("[data-edit=daily]")
        daily.click()
        expect(daily).to_be_disabled()
        page.locator("[data-tab=tank]").click()
        page.locator("#pickFish").click()
        page.locator("[data-edit=add]").click()
        page.locator("[data-edit=feed]").click()
        expect(page.locator("[data-edit=feed]")).to_be_disabled()
        expect(page.locator(".swimmer [data-finish=สายรุ้ง] i")).to_be_visible()
        page.locator("#chooseSkin").click()
        page.locator("#skinMarket [data-skin=treasure]").click()
        self.assertEqual(self.saved()["money"], 30250)
        page.locator("#applySkin").click()
        expect(page.locator("#applySkin")).to_have_text("ใช้อยู่")
        page.locator("#returnTank").click()
        page.reload()
        expect(page.locator("#actionButton")).to_be_enabled()
        saved = self.saved()
        self.assertEqual(saved["money"], 5250)
        self.assertEqual(saved["inventory"][0]["id"], "kept")
        self.assertEqual(saved["museum"]["ปลานิล"]["bestStatus"], "สายรุ้ง")
        snapshot = page.evaluate("""async () => JSON.parse((await import('./js/save.js')).cloudSnapshot())""")
        island = snapshot["progress"]["island"]
        self.assertEqual(island["theme"], "treasure")
        self.assertIn("treasure", island["owned"])
        self.assertEqual(island["tank"], ["ปลานิล"])
        page.locator("#helpButton").click()
        banners = page.locator(".status-guide .status-banner")
        expect(banners).to_have_text(["ธรรมดา", "ทอง", "มรกต", "เพชร", "คริสตัล", "สายรุ้ง"])
        animation = "el => getComputedStyle(el,'::after').animationName"
        finishes = page.locator(".status-guide .fish-effect")
        expect(finishes).to_have_count(5)
        # CSS masks must resolve to the exact same WebP as the img, including
        # under a subpath. A relative URL in CSS may resolve against css/.
        self.assertTrue(finishes.evaluate_all("""els => els.every(el => {
            const img = el.querySelector('img');
            return img.naturalWidth > 0 && getComputedStyle(el.querySelector('i')).maskImage.includes(img.src);
        })"""))
        rainbow = finishes.last.locator("i")
        self.assertEqual(rainbow.evaluate(animation), "prism-sweep")
        self.assertEqual(banners.last.evaluate(animation), "prism-sweep")
        self.assertEqual(banners.first.evaluate(animation), "none")
        page.emulate_media(reduced_motion="reduce")
        self.assertEqual(banners.last.evaluate(animation), "none")
        self.assertEqual(rainbow.evaluate(animation), "none")

    def test_water_guide_pin_forecast_and_awards(self):
        page = self.page
        page.set_viewport_size({"width": 390, "height": 844})
        self.home()
        page.locator("#guideButton").click()
        page.locator("#guideMissing").click()
        page.locator("#guideSearch").fill("ปลาฉลามน้ำจืด")
        page.locator('#bookGrid [data-species="ปลาฉลามน้ำจืด"]').click()
        expect(page.locator(".tip-summary b")).to_have_text("0%")
        before = self.saved()["money"]
        page.locator('#rodPreview [data-rod="jade"]').click()
        expect(page.locator(".tip-summary b")).not_to_have_text("0%")
        self.assertEqual(self.saved()["money"], before)
        page.locator("#pinFish").click()
        expect(page.locator("#pinFish")).to_have_attribute("aria-pressed", "true")
        page.locator("#dialogClose").click()
        expect(page.locator("#guideMissing")).to_have_attribute("aria-pressed", "true")
        page.reload()
        expect(page.locator("#teasers [data-species]").first).to_have_attribute("data-species", "ปลาฉลามน้ำจืด")
        page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          const {fishAt} = await import('./js/locations.js');
          await changeSave(s=>{
            for (const fish of fishAt("river")) s.museum[fish.name] = {count:1,heaviest:10};
            s.journal.companions.rain=1;
            s.journal.best=50;
          });
        }""")
        page.locator("#waterCount").click()
        page.locator('[data-title="river"]').click()
        expect(page.locator('[data-title="river"]')).to_contain_text("ใช้อยู่")
        page.locator('[data-guide="river"]').click()
        expect(page.locator("#bookGrid [data-species]")).to_have_count(0)
        page.locator("#dialogClose").click()
        page.locator("#weatherButton").click()
        expect(page.locator(".forecast > div")).to_have_count(4)
        page.locator('[data-buddy="rain"]').click()
        expect(page.locator('[data-buddy="rain"]')).to_have_attribute("aria-pressed", "true")
        page.locator("#dialogClose").click()
        expect(page.locator("#companion")).to_be_visible()
        page.locator("#profileButton").click()
        expect(page.locator(".angler-title")).to_have_text("เจ้าถิ่นลำธาร")
        page.locator("#dialogClose").click()
        page.locator("#tourButton").click()
        page.locator("#bossDoor").click()
        expect(page.locator('[data-award="tint"]')).to_be_disabled()
        page.locator('[data-award="aura"]').click()
        expect(page.locator('#profileButton [data-aura="true"]')).to_have_count(1)
        page.locator('[data-award="boss"]').click()
        expect(page.locator('[data-award="boss"]')).to_have_attribute("aria-pressed", "true")

    def test_timed_potions_from_shop_to_bag_and_sale(self):
        page = self.page
        page.set_viewport_size({"width": 390, "height": 844})
        self.seed({"gameData": {"money": 9000}})
        self.home()
        page.locator('nav a[href="#shop"]').click()
        page.locator('[data-kind="boost"]').click()
        for kind in ["money", "money", "xp", "weight", "luck"]:
            page.locator(f'[data-item="{kind}"]').click()
        page.locator("#openBag").click()
        expect(page.locator("#bagSummary")).to_contain_text("5 ขวด")
        self.assertEqual(self.saved()["money"], 1500)
        self.assertEqual(self.saved()["bag"]["expiresAt"], {})
        for kind in ["money", "xp", "weight", "luck"]:
            page.locator(f'[data-use="{kind}"]').click()
            # Wait for the locked save to complete before jumping the clock.
            expect(page.locator(f'#bagGrid [data-potion="{kind}"] time')).to_have_text("05:00")
        money = page.locator('#bagGrid [data-potion="money"]')
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        page.clock.set_fixed_time(start + timedelta(seconds=65))
        expect(money.locator("time")).to_have_text("03:55")
        money.get_by_text("ต่อเวลา 5 นาที").click()
        expect(money.locator("time")).to_have_text("08:55")
        page.reload()
        expect(money.locator("time")).to_have_text("08:55")
        expect(page.locator("#bagSummary")).to_contain_text("0 ขวด")
        page.locator('.bag-actions a[href="#game"]').click()
        expect(page.locator("#dockBoosts time")).to_have_count(4)
        page.clock.set_fixed_time(start + timedelta(minutes=5))
        expect(page.locator("#dockBoosts time")).to_have_count(1)
        expect(page.locator("#dockBoosts time")).to_have_text("05:00")
        page.locator("#actionButton").click()
        page.wait_for_selector('#scene[data-state="waiting"]')
        page.clock.set_fixed_time(start + timedelta(minutes=10))
        self.land_fish()
        expect(page.locator("#dockBoosts")).to_be_hidden()
        fish = self.saved()["inventory"][0]
        self.assertEqual(fish["boosts"], ["money"])
        page.locator('nav a[href="#storage"]').click()
        expect(page.locator("[data-sell] .sale-boost")).to_be_visible()
        price = page.evaluate("""async fish => {
            const {priceOf} = await import('./js/economy.js');
            return priceOf({...fish, boosts:[]}) * 1.25;
        }""", fish)
        before = self.saved()["money"]
        page.locator("[data-sell]").click()
        page.locator("#confirmSale").click()
        expect(page.locator(".collection-empty")).to_be_visible()
        self.assertAlmostEqual(self.saved()["money"], before + price)

    def test_expedition_claim_travel_and_preview_matching_gear(self):
        page = self.page
        self.seed({"gameData": {"money": 4700, "museum": {"ปลาคาร์ปปีกหยก": {"count": 1}}}})
        page.goto(self.url + "#bag")
        expect(page.locator("#expeditionCount")).to_have_text("1 / 6")
        page.locator('[data-reward="1"]').click()
        expect(page.locator('[data-reward="1"]')).to_be_disabled()
        self.assertEqual(self.saved()["bag"]["items"], {"money": 1, "xp": 1})
        page.locator('[data-target="882"]').click()
        page.locator("#visitTarget").click()
        page.wait_for_function("localStorage.getItem('lastLocation') === 'sea'")
        page.locator('nav a[href="#shop"]').click()
        page.locator('[data-preview="jade"]').click()
        page.locator("#tryPair").click()
        expect(page.locator('[data-fit="lure"]')).to_have_value("dragonfly")
        expect(page.locator("#wearSet")).to_have_attribute("data-cost", "4700")
        self.assertEqual(self.saved()["money"], 4700)
        page.locator("#wearSet").click()
        expect(page.locator("#clubDialog")).not_to_be_visible()
        self.assertEqual(self.saved()["money"], 0)
        self.assertEqual(self.saved()["tackle"]["rod"], "jade")
        self.assertEqual(self.saved()["tackle"]["lure"], "dragonfly")

    def test_cast_catch_quest_museum_and_sale(self):
        self.seed({"quests": [{"id": 0, "description": "จับปลา 1 ตัว", "type": "catchCount",
                               "target": 1, "progress": 0, "rewardMoney": 100, "rewardXP": 10}]})
        self.home()
        self.page.keyboard.press("Space")
        self.land_fish()
        state = self.saved()
        reward = FIRST_CATCH_GOLD[state["inventory"][0]["rarity"]]
        self.assertEqual(state["money"], 1600 + reward)
        expect(self.page.locator("#catchReveal .new-ribbon")).to_have_text("NEW")
        expect(self.page.locator("#catchReveal .discovery-gold")).to_contain_text(f"+{reward:,} G")
        expect(self.page.locator("#liveCast")).to_contain_text("รางวัลจับครั้งแรก")
        expect(self.page.locator("#catchReveal .silhouette")).to_have_count(0)
        self.assertEqual(state["completedDockQuests"], 1)
        self.page.locator("#profileButton").click()
        self.page.locator("#editProfile").click()
        expect(self.page.locator('[data-portrait="octopus"]')).to_have_attribute("data-locked", "false")
        self.page.locator("#dialogClose").click()
        self.assertEqual(state["tackle"]["bait"], 9)
        self.assertEqual(state["totalCasts"]["value"], 1)
        fish = state["inventory"][0]
        self.assertGreater(fish["weight"], 0)
        self.assertEqual(state["museum"][fish["name"]]["count"], 1)
        self.assertEqual(state["season"]["landed"], 1)
        self.assertEqual(state["season"]["species"], [fish["name"]])
        self.assertGreaterEqual(state["season"]["rp"], 5)
        self.page.locator("#recentButton").click()
        expect(self.page.locator("#recentList")).to_contain_text(fish["name"])
        expect(self.page.locator("#recentList .new-ribbon")).to_have_text("NEW")
        self.page.keyboard.press("Escape")
        self.page.locator('nav a[href*="storage"]').click()
        self.page.locator("[data-sell]").click()
        self.page.locator("#cancelSale").click()
        self.assertEqual(len(self.saved()["inventory"]), 1)
        self.page.locator("#sellBatch").click()
        self.page.locator("#confirmSale").click()
        expect(self.page.locator(".collection-empty")).to_be_visible()
        self.assertGreater(self.saved()["money"], 1600 + reward)
        self.page.locator('nav a[href*="museum"]').click()
        expect(self.page.locator("#collectionGrid .new-ribbon")).to_be_visible()
        self.page.locator("#collectionGrid [data-species]").first.click()
        expect(self.page.locator("#dialogTitle")).to_have_text(fish["name"])
        expect(self.page.locator("#dialogBody")).to_contain_text("วันที่ทำสถิติ")
        self.page.reload()
        expect(self.page.locator("#collectionCount")).to_contain_text("ค้นพบ 1")

    def test_touch_drag_release_counter_and_no_accidental_recast(self):
        # Advance rAF deterministically, including through the counter window.
        page = self.page
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(seconds=5))
        page.set_viewport_size({"width": 390, "height": 844})
        expires = int((start.timestamp() + 300) * 1000)
        self.seed({"gameData": {"bag": {"expiresAt": dict.fromkeys(["money","xp","weight","luck"],expires)}}})
        self.home()
        timers = page.locator("#dockBoosts")
        expect(timers.locator("time")).to_have_count(4)
        initial_timers = timers.bounding_box()
        touch = self.context.new_cdp_session(page)
        touch.send("Emulation.setTouchEmulationEnabled", {"enabled": True})

        def finger(action, target="#actionButton"):
            rect = page.locator(target).bounding_box()
            center = {"x": rect["x"] + rect["width"]/2, "y": rect["y"] + rect["height"]/2}
            touch.send("Input.dispatchTouchEvent", {
                "type": "touch" + action,
                "touchPoints": [] if action == "End" else [center],
            })

        # The first river species is a dasher. Lock its opening swim duration.
        page.evaluate("window.originalRandom = Math.random; Math.random = () => 0.00001")
        page.locator("#actionButton").click(force=True)
        expect(page.locator("#scene")).to_have_attribute("data-state", "casting")
        page.clock.run_for(1200)
        page.evaluate("Math.random = window.originalRandom")
        expect(page.locator("#phaseTitle")).to_have_text("Lv.1 · เย่อเบ็ด")
        health = page.locator("#fishHealth")
        cue = page.locator("#fishHealthCue")
        expect(cue).to_be_visible()
        expect(page.locator("#phaseHint")).to_be_hidden()
        expect(page.locator("#battleFlash")).to_be_hidden()
        expect(page.locator("#actionButton")).to_have_attribute("aria-describedby", "fishHealthCue")
        expect(health).to_have_attribute("aria-valuenow", "100")
        self.assertEqual(timers.bounding_box(), initial_timers)
        first = page.locator("#tensionBar").evaluate("el => parseFloat(el.style.getPropertyValue('--start'))")
        expect(page.locator("#fishBattleHud")).to_be_visible()
        self.assertLess(cue.bounding_box()["y"], page.locator("#meter").bounding_box()["y"])
        self.assertLess(page.locator("#meter").bounding_box()["y"], page.locator("#catchProgress").bounding_box()["y"])
        finger("Start", "#scene")
        page.clock.run_for(700)
        self.assertLess(int(health.get_attribute("aria-valuenow")), 100)
        self.assertGreater(page.locator("#tensionBar").evaluate("el => parseFloat(el.style.getPropertyValue('--start'))"), first)
        finger("Move", "#scene")
        finger("End")
        page.clock.run_for(400)
        expect(page.locator("#actionButton")).to_have_attribute("aria-pressed", "false")
        finger("Start")
        page.clock.run_for(450)
        expect(page.locator("#scene")).to_have_attribute("data-move", "warning")
        expect(cue).to_have_text("ปล่อย!")
        expect(page.locator("#battleFlash")).to_be_hidden()
        finger("End")
        page.clock.run_for(1150)
        expect(page.locator("#scene")).to_have_attribute("data-move", "rest")
        before = page.locator("#catchBar").evaluate("el => el.value")
        finger("Start", "#scene")
        page.clock.run_for(50)
        expect(page.locator("#battleFlash")).to_have_text("PERFECT!")
        self.assertGreater(page.locator("#catchBar").evaluate("el => el.value"), before + 10)
        page.clock.run_for(1000)
        expect(page.locator("#scene")).to_have_attribute("data-state", "caught")
        finger("End")
        page.clock.run_for(300)
        expect(page.locator("#scene")).to_have_attribute("data-state", "caught")
        self.assertEqual(self.saved()["tackle"]["bait"], 9)
        self.assertEqual(self.saved()["totalCasts"]["value"], 1)
        expect(health).to_be_hidden()
        expect(page.locator("#phaseHint")).to_be_visible()
        expect(page.locator("#phaseHint")).to_contain_text("(+5%)")
        expect(page.locator("#actionButton")).to_have_attribute("aria-describedby", "phaseHint")
        self.assertEqual(timers.bounding_box(), initial_timers)
        hp = self.saved()["inventory"][0]["hp"]
        self.assertTrue(0 < hp < 100)
        expect(page.locator("#catchReveal")).to_contain_text(f"ปลาเป็น · {hp} HP")

    def test_reel_on_entire_dock_and_lock_navigation_until_settled(self):
        page = self.page
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(seconds=5))
        self.seed({"gameData": {"money": 5000}})
        self.home()
        page.locator("#scene").click(force=True)
        expect(page.locator("#scene")).to_have_attribute("data-state", "ready")
        self.assertEqual(self.saved()["tackle"]["bait"], 10)
        page.locator("#actionButton").click(force=True)
        # Network and save locks run outside the paused animation clock.
        # Start advancing the cast only after bait has been charged.
        expect(page.locator("#scene")).to_have_attribute("data-state", "casting")
        page.clock.run_for(600)
        expect(page.locator("#scene")).to_have_attribute("data-state", "waiting")
        page.locator("#helpButton").click(force=True)
        expect(page.locator("#clubDialog")).to_be_visible()
        page.clock.run_for(1100)
        expect(page.locator("#scene")).to_have_attribute("data-state", "reeling")
        expect(page.locator("#clubDialog")).not_to_be_visible()
        scene = page.locator("#scene").bounding_box()
        page.mouse.move(scene["x"]+scene["width"]*.25, scene["y"]+scene["height"]*.45)
        page.mouse.down()
        page.clock.run_for(200)
        expect(page.locator("#actionButton")).to_have_attribute("aria-pressed", "true")
        page.mouse.up()
        page.clock.run_for(20)
        expect(page.locator("#actionButton")).to_have_attribute("aria-pressed", "false")
        expect(page.locator("body")).to_have_attribute("data-fishing-locked", "")
        # The former menu target itself is now a reel surface.
        bag = page.locator('nav a[href="#bag"]').bounding_box()
        page.mouse.move(bag["x"]+bag["width"]/2, bag["y"]+bag["height"]/2)
        page.mouse.down()
        page.clock.run_for(30)
        expect(page.locator("#actionButton")).to_have_attribute("aria-pressed", "true")
        page.mouse.up()
        page.clock.run_for(30)
        expect(page.locator("#actionButton")).to_have_attribute("aria-pressed", "false")
        # Even synthetic clicks and direct SPA hash navigation cannot bypass the lock.
        page.evaluate("""() => {
          for (const selector of ['#helpButton','#profileButton','#guideButton','#questButton',
            '#recentButton','#dockOdds','#dockBaitLink','.outfit-link','nav a[href="#bag"]'])
            document.querySelector(selector).click();
          location.hash = 'shop';
        }""")
        expect(page.locator("#clubDialog")).not_to_be_visible()
        expect(page.locator("body")).to_have_attribute("data-page", "game")
        expect(page).to_have_url(self.url + "#game")
        expect(page.locator("#scene")).to_have_attribute("data-state", "reeling")
        self.assertEqual(self.saved()["tackle"]["bait"], 9)
        # Let the fish escape naturally, then every menu is available again.
        page.clock.run_for(15000)
        expect(page.locator("#scene")).to_have_attribute("data-state", "escaped")
        expect(page.locator("body")).not_to_have_attribute("data-fishing-locked", "")
        page.locator("#helpButton").click(force=True)
        expect(page.locator("#clubDialog")).to_be_visible()
        page.locator("#dialogClose").click(force=True)
        page.locator('nav a[href="#bag"]').click(force=True)
        expect(page.locator("body")).to_have_attribute("data-page", "bag")

    def test_escape_and_retry_charge_once(self):
        # A random one-fish quest can pay out on the retry and mask the cost.
        self.seed({"gameData": {"money": 5000},
                   "quests": [{"id": "catchCount/3", "type": "catchCount", "description": "จับปลา 3 ตัว",
                               "target": 3, "progress": 0, "rewardMoney": 45, "rewardXP": 6}]})
        self.home()
        self.page.locator("#actionButton").click()
        self.page.wait_for_selector('#scene[data-state="reeling"]')
        expect(self.page.locator("#locationButton")).to_be_disabled()
        self.page.keyboard.down("Space")
        expect(self.page.locator("#phaseTitle")).to_have_text("สายเบ็ดขาด!")
        self.page.keyboard.up("Space")
        expect(self.page.locator("#retryButton")).to_be_visible()
        escaped_name = self.page.locator("#phaseHint").inner_text().split(" หลุด")[0]
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.quests)[0].progress"), 0)
        self.assertEqual(self.saved()["money"], 5000)
        self.assertNotIn(escaped_name, self.saved()["museum"])
        expect(self.page.locator("#catchReveal")).to_be_hidden()
        self.assertEqual(self.saved()["tackle"]["bait"], 9)
        injury = next(iter(self.saved()["pendingFishing"].values()))["fish"]["hp"]
        self.assertLess(injury, 100)
        self.page.locator("#retryButton").click()
        expect(self.page.locator("#fishHealth")).to_have_attribute("aria-valuenow", str(injury))
        self.land_fish()
        state = self.saved()
        fish = state["inventory"][0]
        self.assertLessEqual(fish["hp"], injury)
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.quests)[0].progress"), 1)
        self.assertEqual(state["money"], 5000 + FIRST_CATCH_GOLD[fish["rarity"]])
        self.assertEqual(state["tackle"]["bait"], 4)
        self.assertEqual(fish["name"], escaped_name)
        self.assertEqual(state["museum"][escaped_name]["count"], 1)
        expect(self.page.locator("#catchReveal .new-ribbon")).to_be_visible()

    def test_dead_fish_freezes_the_meter_until_pulled_ashore(self):
        page = self.page
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.clock.pause_at(start + timedelta(seconds=5))
        self.seed({"gameData": {"tackle": {"bait": 80}}})
        self.home()
        # Keep the same fish on paid retries and pull against it until it dies.
        page.evaluate("Math.random = () => 0.00001")
        scene = page.locator("#scene")
        for attempt in range(8):
            page.locator("#retryButton" if attempt else "#actionButton").click(force=True)
            expect(scene).to_have_attribute("data-state", "casting")
            page.clock.run_for(1200)
            expect(scene).to_have_attribute("data-state", "reeling")
            page.keyboard.down("Space")
            for _ in range(25):
                page.clock.run_for(100)
                if scene.get_attribute("data-move") == "dead" or scene.get_attribute("data-state") != "reeling":
                    break
            page.keyboard.up("Space")
            if scene.get_attribute("data-move") == "dead":
                break
            expect(scene).to_have_attribute("data-state", "escaped")
        expect(scene).to_have_attribute("data-move", "dead")
        expect(page.locator("#fishHealth")).to_have_attribute("aria-valuenow", "0")
        expect(page.locator("#battleFlash")).to_be_hidden()
        expect(page.locator("#fishHealthCue")).to_have_text("ดึงขึ้นฝั่ง")
        expect(page.locator("#phaseHint")).to_be_hidden()
        meter = """() => [tensionBar.style.cssText, tensionMarker.style.left,
                            lineEnd.style.transform, tensionPercent.textContent]"""
        frozen = page.evaluate(meter)
        progress = page.locator("#catchBar").evaluate("bar => bar.value")
        page.clock.run_for(2500)
        self.assertEqual(page.evaluate(meter), frozen)
        self.assertEqual(page.locator("#catchBar").evaluate("bar => bar.value"), progress)
        expect(scene).to_have_attribute("data-state", "reeling")
        page.keyboard.down("Space")
        page.clock.run_for(100)
        self.assertGreater(page.locator("#catchBar").evaluate("bar => bar.value"), progress)
        self.assertEqual(page.evaluate(meter), frozen)
        page.clock.run_for(900)
        page.keyboard.up("Space")
        expect(scene).to_have_attribute("data-state", "caught")
        expect(page.locator("#catchReveal")).to_contain_text("ปลาตาย · ราคา 50%")
        self.assertEqual(self.saved()["inventory"][0]["hp"], 0)

    def test_dead_and_legacy_fish_price_in_storage_and_batch_sale(self):
        fish = {"name": "ปลากระดี่", "weight": 1, "rarity": "common"}
        self.seed({"gameData": {"money": 20, "inventory": [fish, {**fish, "hp": 0}]}})
        page = self.page
        page.goto(self.url + "#storage")
        rows = page.locator("#collectionGrid .fish-card")
        expect(rows.filter(has_text="ปลาเป็น").locator(".sell-btn")).to_contain_text("6 G")
        dead = rows.filter(has_text="ปลาตาย")
        expect(dead.locator(".sell-btn")).to_contain_text("3 G")
        dead.locator(".specimen").click()
        expect(page.locator("#dialogBody")).to_contain_text("ปลาตาย · ราคาขาย 50%")
        page.locator("#dialogClose").click()
        page.locator("#sellBatch").click()
        expect(page.locator("#dialogBody")).to_contain_text("ปลาตาย 1 ตัว")
        page.locator("#confirmSale").click()
        expect(rows).to_have_count(0)
        self.assertEqual(self.saved()["money"], 29)

    def test_legacy_save_and_overlapping_sales(self):
        small = {"name": "ปลากระดี่", "weight": 1, "rarity": "common"}
        large = {"name": "ปลากราย", "weight": 9, "rarity": "rare"}
        self.seed({"gameData": {"money": 10, "totalCasts": 2, "totalWeight": 10,
                               "heaviestFish": large, "inventory": [small, large],
                               "museum": {small["name"]: {"count": 1, "heaviest": 1}},
                               "playerId": "P-legacy", "customField": 27}})
        self.page.goto(self.url + "storage.html")
        expect(self.page.locator("#collectionGrid .fish-card")).to_have_count(2)
        self.page.locator("#rarityFilter").select_option("common")
        self.page.locator("#sellBatch").click()
        other = self.context.new_page()
        other.goto(self.url + "storage.html")
        # The second tab sells the same common fish from a sorted list.
        other.locator("#collectionGrid .fish-card").filter(has_text=small["name"]).locator("[data-sell]").click()
        other.locator("#confirmSale").click()
        expect(other.locator("#collectionGrid .fish-card")).to_have_count(1)
        self.page.locator("#confirmSale").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        state = self.saved()
        self.assertEqual([f["name"] for f in state["inventory"]], [large["name"]])
        self.assertEqual(state["money"], 16)
        self.assertEqual(state["totalCasts"]["value"], 0)  # One-time aggregate reset.
        self.assertEqual(state["customField"], 27)
        self.assertEqual(state["playerId"], "P-legacy")
        self.page.goto(self.url + "index.html")
        expect(self.page.locator("#statRecord")).to_have_text("—")
        expect(self.page.locator("#statWeight")).to_have_text("0 กก.")
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        self.assertEqual(self.saved()["tackle"]["bait"], 9)
        self.assertEqual(self.saved()["money"], 16)

    def test_shop_preview_purchase_equip_and_overflow(self):
        self.seed({"gameData": {"money": 120000, "playerId": "P-shop", "currentLevel": 1}})
        self.home()
        self.page.locator(".outfit-link").click()
        self.page.locator("#tryLoadout").click()
        self.page.locator('[data-fit="rod"]').select_option("cosmic")
        self.page.locator('[data-fit="lure"]').select_option("diamond")
        expect(self.page.locator("#fitStats")).to_contain_text("33,330")
        expect(self.page.locator("#fitStats")).to_contain_text("+1,060%")
        expect(self.page.locator("#wearSet")).to_be_disabled()
        self.page.keyboard.press("Escape")
        self.assertEqual(self.saved()["money"], 120000)
        self.page.locator('[data-item="fiber"]').click()
        expect(self.page.locator('[data-item="fiber"]')).to_have_attribute("data-action", "equip")
        self.page.locator('[data-item="fiber"]').click()
        expect(self.page.locator('[data-item="fiber"]')).to_have_attribute("data-action", "worn")
        self.page.locator('[data-kind="lure"]').click()
        self.page.locator('[data-item="silver"]').click()
        expect(self.page.locator('[data-item="silver"]')).to_have_attribute("data-action", "equip")
        self.page.locator('[data-preview="silver"]').click()
        expect(self.page.locator("#fitStats")).to_contain_text("+15%")
        self.page.locator("#wearSet").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator('[data-kind="bait"]').click()
        self.page.locator('[data-item="pocket"]').click()
        expect(self.page.locator("#shopBait")).to_have_text("20/10")
        # Overflow remains purchasable and persisted, without the removed copy.
        expect(self.page.locator("#baitClock")).to_have_text("ฟื้นครบแล้ว")
        self.assertEqual(self.page.locator("#shopLimit").count(),0)
        self.assertNotIn("เกินเพดาน", self.page.locator(".bait-book").inner_text())
        self.assertEqual(self.saved()["tackle"]["bait"],20)
        self.assertIsNone(self.saved()["tackle"]["nextBaitAt"])
        self.page.reload()
        expect(self.page.locator("#shopBait")).to_have_text("20/10")
        self.assertEqual(self.saved()["money"], 104000)
        self.page.locator('nav a[href="#game"]').click()
        expect(self.page.locator("#dockRod")).to_have_text("ไฟเบอร์")
        expect(self.page.locator("#dockLure")).to_have_text("เหยื่อเงิน")
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        expect(self.page.locator("#clubHeader")).to_have_attribute("inert", "")
        expect(self.page.locator("#dockRod")).to_have_text("ไฟเบอร์")
        self.land_fish()
        self.page.locator('nav a[href="#shop"]').click()
        self.page.locator('[data-kind="rod"]').click()
        self.page.locator('[data-item="bamboo"]').click()
        expect(self.page.locator('[data-item="bamboo"]')).to_have_attribute("data-action", "worn")
        self.page.locator('nav a[href="#game"]').click()
        expect(self.page.locator("#dockRod")).to_have_text("ไม้ไผ่")
        expect(self.page.locator("#dockBait")).to_have_text("19")

    def test_mod_preview_purchase_and_dock(self):
        self.seed({"gameData": {"money": 7200}})
        page = self.page
        page.goto(self.url + "#shop/mod")
        expect(page.locator('[data-category="mod"].shop-card')).to_have_count(12)
        page.locator('[data-preview="cushion"]').click()
        expect(page.locator(".battle-stats")).to_contain_text("30%")
        page.locator('[data-fit="rod"]').select_option("jade")
        page.locator("#tryPair").click()
        expect(page.locator('[data-fit="mod"]')).to_have_value("cushion")
        expect(page.locator(".battle-stats")).to_contain_text("38.4%")
        expect(page.locator("#wearSet")).to_have_attribute("data-cost", "7200")
        page.locator("#wearSet").click()
        expect(page.locator("#clubDialog")).not_to_be_visible()
        self.assertEqual(self.saved()["money"], 0)
        page.reload()
        expect(page.locator('[data-item="cushion"]')).to_be_disabled()
        page.locator('nav a[href="#game"]').click()
        expect(page.locator("#dockMod")).to_contain_text("สายถนอมปลา")
        page.locator("#dockMod").click()
        page.locator('[data-item="standard"]').click()
        expect(page.locator('[data-item="standard"]')).to_have_attribute("data-action", "worn")
        page.locator('[data-item="cushion"]').click()
        expect(page.locator('[data-item="cushion"]')).to_have_attribute("data-action", "worn")
        self.assertEqual(self.saved()["tackle"]["mod"], "cushion")

    def test_upgraded_mod_equips_alone_and_survives_reload(self):
        self.seed({"gameData": {"money": 1000000}})
        page = self.page
        page.goto(self.url + "#shop/mod")
        page.locator('[data-preview="chrono"]').click()
        expect(page.locator(".battle-stats")).to_contain_text("+0.10")
        page.locator("#wearSet").click()
        expect(page.locator("#clubDialog")).not_to_be_visible()
        page.locator('[data-item="pearl"]').click()
        expect(page.locator('[data-item="pearl"]')).to_have_attribute("data-action", "equip")
        self.assertEqual(self.saved()["tackle"]["mod"], "chrono")
        page.locator('[data-item="pearl"]').click()
        expect(page.locator('[data-item="pearl"]')).to_have_attribute("data-action", "worn")
        self.assertEqual(self.saved()["money"], 625000)
        self.assertCountEqual(self.saved()["tackle"]["ownedMods"], ["standard","chrono","pearl"])
        page.reload()
        expect(page.locator('[data-item="chrono"]')).to_have_attribute("data-action", "equip")
        page.locator('[data-preview="pearl"]').click()
        expect(page.locator(".battle-stats")).to_contain_text("34%")
        expect(page.locator(".battle-stats")).not_to_contain_text("สวนกลับ")
        page.locator("#dialogClose").click()
        page.locator('nav a[href="#game"]').click()
        expect(page.locator("#dockModArt")).to_have_attribute("src", "./assets/tackle/mod-pearl.webp")

    def test_touch_before_game_load_and_after_load(self):
        context = guest_context(self.browser, self.url, viewport={"width":1024,"height":690}, has_touch=True, is_mobile=True)
        try:
            page = context.new_page()
            held = []
            page.route("**/js/spa.js", lambda route: held.append(route))
            page.goto(self.url, wait_until="commit")
            page.wait_for_selector("#scene")
            session = context.new_cdp_session(page)
            for stage in ["loading", "ready"]:
                if stage == "loading":
                    self.assertTrue(held)
                    expect(page.locator("#clubHeader")).to_be_empty()
                else:
                    held[0].continue_()
                    expect(page.locator("#clubHeader nav")).to_be_visible()
                for distance in range(30, 250, 20):
                    session.send("Input.dispatchTouchEvent", {
                        "type": "touchStart" if distance == 30 else "touchMove",
                        "touchPoints": [{"x": 400 + sign*distance, "y": 275} for sign in [-1,1]],
                    })
                session.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
                page.touchscreen.tap(300, 240)
                page.touchscreen.tap(300, 240)
                session.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[{"x":65,"y":95}]})
                page.wait_for_timeout(750)
                session.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
                self.assertEqual(page.evaluate("visualViewport.scale"), 1, stage)
                self.assertEqual(page.evaluate("getSelection().toString()"), "", stage)
        finally:
            context.close()

    def test_loadout_purchase_charges_only_unowned_and_equips_atomically(self):
        self.seed({"gameData": {"money": 70000, "tackle": {"ownedRods": ["bamboo", "fiber"]}}})
        self.home()
        self.page.locator(".outfit-link").click()
        self.page.locator("#tryLoadout").click()
        rod = self.page.locator('[data-fit="rod"]')
        lure = self.page.locator('[data-fit="lure"]')
        wear = self.page.locator("#wearSet")
        rod.select_option("carbon")
        lure.select_option("diamond")
        expect(wear).to_be_disabled()
        expect(wear).to_have_attribute("data-cost", "795000")
        self.assertEqual(self.saved()["money"], 70000)
        rod.select_option("fiber")
        lure.select_option("silver")
        expect(wear).to_have_text("ซื้อและสวม · 5,000 G")
        expect(wear).to_be_enabled()
        wear.click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        state = self.saved()
        self.assertEqual(state["money"], 65000)
        self.assertEqual(state["tackle"]["rod"], "fiber")
        self.assertEqual(state["tackle"]["lure"], "silver")
        self.assertIn("silver", state["tackle"]["ownedLures"])
        self.page.locator("#tryLoadout").click()
        expect(wear).to_have_text("กำลังสวมชุดนี้")
        expect(wear).to_be_disabled()
        rod.select_option("carbon")
        expect(wear).to_have_text("ซื้อและสวม · 45,000 G")
        wear.click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.assertEqual(self.saved()["money"], 20000)
        self.page.locator("#tryLoadout").click()
        rod.select_option("bamboo")
        lure.select_option("wood")
        expect(wear).to_have_attribute("data-cost", "0")
        expect(wear).to_have_text("สวมชุดนี้")
        wear.click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.assertEqual(self.saved()["money"], 20000)
        self.page.locator("#tryLoadout").click()
        rod.select_option("titanium")
        lure.select_option("gold")
        expect(wear).to_have_attribute("data-cost", "230000")
        expect(wear).to_be_disabled()
        self.assertEqual(self.saved()["money"], 20000)

    def test_specialist_bait_cost_and_rod_switch(self):
        self.seed({"gameData": {"tackle": {"ownedRods": ["bamboo", "sovereign"],
                                             "rod": "sovereign", "bait": 4}}})
        self.home()
        expect(self.page.locator("#actionButton .cast-price")).to_have_text("5 เหยื่อ")
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#phaseHint")).to_contain_text("5 ชิ้น")
        self.assertEqual(self.saved()["tackle"]["bait"], 4)
        self.page.evaluate("""async () => {
          const save = await import('/js/save.js');
          await save.equipItems({rod: 'bamboo'});
        }""")
        expect(self.page.locator("#actionButton .cast-price")).to_have_text("1 เหยื่อ")
        self.page.locator("#actionButton").click()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling")
        self.assertEqual(self.saved()["tackle"]["bait"], 3)

    def test_empty_bait_emergency_and_offline_refill(self):
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        due = int((start + timedelta(minutes=5)).timestamp()*1000)
        self.seed({"gameData": {"money": 0, "tackle": {"bait": 0, "nextBaitAt": due}}})
        self.home()
        self.page.locator("#actionButton").click()
        self.page.locator('#phaseHint a[href="#shop/bait"]').click()
        expect(self.page.locator('[data-kind="bait"]')).to_have_attribute("aria-pressed", "true")
        self.page.locator("#emergencyBait").click()
        expect(self.page.locator("#shopBait")).to_have_text("1/10")
        expect(self.page.locator("#emergencyBait")).to_be_hidden()
        self.page.clock.set_fixed_time(start + timedelta(minutes=4, seconds=59))
        self.page.reload()
        expect(self.page.locator("#shopBait")).to_have_text("1/10")
        self.page.clock.set_fixed_time(start + timedelta(minutes=5))
        expect(self.page.locator("#shopBait")).to_have_text("2/10")
        self.page.clock.set_fixed_time(start + timedelta(hours=18))
        self.page.reload()
        expect(self.page.locator("#shopBait")).to_have_text("10/10")
        self.assertIsNone(self.saved()["tackle"]["nextBaitAt"])

    def test_retired_fish_are_removed_from_saved_collections_and_totals(self):
        old = {"id": "removed", "name": "ปลากริม", "rarity": "common", "location": "river", "weight": 1}
        active = {"id": "active", "name": "ปลานิล", "rarity": "common", "location": "river", "weight": 2}
        self.seed({"gameData": {"money": 2000, "currentLevel": 10, "currentXP": 11,
            "totalCasts": 12, "totalWeight": 99, "heaviestFish": old,
            "inventory": [old, active], "recentCatches": [old, active],
            "museum": {old["name"]: {"count": 5, "heaviest": 1}, active["name"]: {"count": 1, "heaviest": 2}},
            "pendingFishing": {"old": {"fish": old}}}})
        self.home()
        state = self.saved()
        self.assertEqual([f["name"] for f in state["inventory"]], [active["name"]])
        self.assertEqual([f["name"] for f in state["recentCatches"]], [active["name"]])
        self.assertEqual(list(state["museum"]), [active["name"]])
        self.assertEqual(state["pendingFishing"], {})
        self.assertEqual(state["currentLevel"], 10)
        self.assertEqual(state["currentXP"], 11)
        expect(self.page.locator("#statCaught")).to_have_text("0 ตัว")
        expect(self.page.locator("#statWeight")).to_have_text("0 กก.")
        expect(self.page.locator("#statRecord")).to_have_text("—")
        self.page.locator('nav a[href="#museum"]').click()
        expect(self.page.locator("#collectionGrid .fish-card")).to_have_count(1)
        expect(self.page.locator("#collectionGrid")).not_to_contain_text(old["name"])
        expect(self.page.locator("#collectionCount")).not_to_contain_text("เก่า")
        self.page.locator("#collectionGrid [data-species]").first.click()
        expect(self.page.locator("#dialogBody")).not_to_contain_text("ตกใหม่ไม่ได้")
        self.page.reload()
        expect(self.page.locator("#collectionGrid .fish-card")).to_have_count(1)
        self.assertEqual(self.saved()["fishStatsVersion"], 1)

    def test_high_level_bait_refill_and_shop_countdown(self):
        start = datetime(2026, 12, 18, 13, 42, tzinfo=timezone.utc)
        self.seed({"gameData": {"money": 1000, "currentLevel": 30, "tackle": {"bait": 0}}})
        self.home()
        self.page.goto(self.url + "#shop/bait")
        expect(self.page.locator("#shopEquipped")).to_contain_text("1:30")
        expect(self.page.locator("#baitClock")).to_have_text("+1 ชิ้นใน 1:30")
        self.assertEqual(self.saved()["tackle"]["baitIntervalMs"], 90000)
        self.page.clock.set_fixed_time(start + timedelta(seconds=89))
        self.page.reload()
        expect(self.page.locator("#shopBait")).to_have_text("0/68")
        expect(self.page.locator("#baitClock")).to_have_text("+1 ชิ้นใน 0:01")
        self.page.clock.set_fixed_time(start + timedelta(seconds=90))
        expect(self.page.locator("#shopBait")).to_have_text("1/68")
        self.page.clock.set_fixed_time(start + timedelta(seconds=360))
        self.page.reload()
        expect(self.page.locator("#shopBait")).to_have_text("4/68")

    def test_mobile_locations_guide_and_settings(self):
        self.page.set_viewport_size({"width": 360, "height": 780})
        self.home()
        self.page.locator("#locationButton").click()
        choices = self.page.locator(".water-choice")
        expect(choices).to_have_count(13)
        waters = choices.evaluate_all("(els) => els.map(e => e.dataset.water)")
        self.assertEqual(len(set(waters)), 13)
        for choice in choices.all():
            choice.scroll_into_view_if_needed()
            self.assertTrue(choice.locator("img").evaluate("img => img.decode().then(() => img.naturalWidth > 0)"))
        expect(self.page.locator("#bookPager")).to_have_count(0)
        self.page.locator('[data-water="frostlake"]').click()
        expect(self.page.locator("#waterName")).to_have_text("ทะเลสาบน้ำแข็ง")
        self.page.locator("#guideButton").click()
        self.page.locator("#guideRarity").select_option("cosmic")
        specimen = self.page.locator("#bookGrid [data-species]").first
        species_name = specimen.get_attribute("data-species")
        specimen.click()
        expect(self.page.locator("#dialogTitle")).to_have_text(species_name)
        expect(self.page.locator("#dialogBack")).to_be_hidden()
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        expect(self.page.locator("#dialogTitle")).to_contain_text("คู่มือปลา")
        expect(self.page.locator("#guideRarity")).to_have_value("cosmic")
        expect(self.page.locator("#bookGrid [data-species]").first).to_be_visible()
        # Closing a guide fish by Escape follows the same route as X.
        self.page.locator("#bookGrid [data-species]").first.click()
        expect(self.page.locator("#dialogBack")).to_be_hidden()
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#guideRarity")).to_have_value("cosmic")
        # From the guide itself X/Escape must still close the modal.
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator("#audioButton").click()
        expect(self.page.locator("#audioButton")).to_have_attribute("aria-pressed", "false")
        self.page.locator("#profileButton").click()
        self.page.locator("#settingMotion").select_option("low")
        self.page.keyboard.press("Escape")
        self.page.reload()
        expect(self.page.locator("#waterName")).to_have_text("ทะเลสาบน้ำแข็ง")
        expect(self.page.locator("#audioButton")).to_have_attribute("aria-pressed", "false")
        expect(self.page.locator("html")).to_have_attribute("data-motion", "low")
        self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), 360)
        self.page.locator("#questButton").click()
        self.page.locator("#rerollBtn").click()
        expect(self.page.locator("#rerollBtn")).to_be_disabled()
        self.page.keyboard.press("Escape")
        self.page.locator("#tourButton").click()
        expect(self.page.locator("#tourClock")).to_be_visible()

    def test_fish_detail_x_returns_to_filtered_guide_same_scroll(self):
        self.page.set_viewport_size({"width": 320, "height": 480})
        self.home()
        self.page.locator("#guideButton").click()
        self.page.locator("#guideRarity").select_option("common")
        self.page.locator("#guideSearch").fill("ปลา")
        grid = self.page.locator("#bookGrid")
        specimen = grid.locator("[data-species]").last
        specimen.scroll_into_view_if_needed()
        expected_first = specimen.get_attribute("data-species")
        specimen.click()
        # The click may align the card before opening, but the old rail's
        # position must be restored on return. The last card must stay visible.
        expect(self.page.locator("#dialogTitle")).to_have_text(expected_first)
        expect(self.page.locator("#dialogBack")).to_be_hidden()
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).to_be_visible()
        expect(self.page.locator("#dialogTitle")).to_contain_text("คู่มือปลา")
        expect(self.page.locator("#guideRarity")).to_have_value("common")
        expect(self.page.locator("#guideSearch")).to_have_value("ปลา")
        expect(self.page.locator("#bookPager")).to_have_count(0)
        expect(grid.locator("[data-species]").last).to_have_attribute("data-species", expected_first)
        expect(grid.locator("[data-species]").last).to_be_in_viewport()
        self.assertGreater(grid.evaluate("el => el.scrollLeft"), 0)
        # The guide's X still exits normally.
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#clubDialog")).not_to_be_visible()

    def test_music_loop_output_resume_and_independent_settings(self):
        self.context.add_init_script("""(() => {
          const audio = window.probe = {music:[], interrupted:false,resumes:0};
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function(...args) {
            if (this.loop && this.loopEnd > 90) {
              audio.music.push(this);
              audio.ctx = this.context;
              const analyser = audio.analyser = this.context.createAnalyser();
              this.connect(analyser);
              audio.active = () => {
                const samples = new Float32Array(analyser.fftSize);
                analyser.getFloatTimeDomainData(samples);
                return samples.some(v => Math.abs(v) > .002);
              };
            }
            return start.apply(this,args);
          };
          const realState = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'state').get;
          Object.defineProperty(AudioContext.prototype,'state',{
            get(){ return audio.interrupted ? 'interrupted' : realState.call(this); }
          });
          const resume = AudioContext.prototype.resume;
          AudioContext.prototype.resume = function() {
            audio.resumes++;
            audio.interrupted = false;
            return resume.call(this);
          };
        })()""")
        self.home()
        page = self.page
        page.locator("#profileButton").click()
        page.wait_for_function("probe.music.length === 1 && probe.active()", timeout=12000)
        self.assertTrue(page.evaluate("""() => {
          const src = probe.music[0], buf = src.buffer;
          const a = buf.getChannelData(0), begin = Math.round(src.loopStart*buf.sampleRate);
          const end = Math.round(src.loopEnd*buf.sampleRate);
          return end-begin === 96*buf.sampleRate && end < buf.length &&
            Math.abs(a[begin] - a[end-1]) < .05;
        }"""))
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        page.wait_for_function("probe.ctx.state === 'suspended'")
        page.evaluate("window.dispatchEvent(new Event('pageshow'))")
        page.wait_for_function("probe.ctx.state === 'running' && probe.active()")
        page.evaluate("""async () => {
          await probe.ctx.suspend();
          probe.interrupted = true;
          window.dispatchEvent(new Event('focus'));
        }""")
        page.wait_for_function("probe.ctx.state === 'running' && probe.active()")
        self.assertEqual(page.evaluate("probe.music.length"),1)
        page.locator("#settingMusic").uncheck()
        self.assertTrue(page.locator("#settingWater").is_checked())
        self.assertEqual(page.evaluate("localStorage.getItem('club.audio.music')"),"off")
        page.locator("#settingMusic").check()
        page.wait_for_function("probe.music.length === 2 && probe.active()")
        page.reload()
        page.locator("#profileButton").click()
        expect(page.locator("#settingMusic")).to_be_checked()

    def test_habitat_sound_changes_and_stops_in_settings(self):
        self.context.add_init_script("""(() => {
          window.waterFilters = [];
          window.stoppedLoops = 0;
          const filter = BaseAudioContext.prototype.createBiquadFilter;
          BaseAudioContext.prototype.createBiquadFilter = function() {
            const node = filter.call(this);
            waterFilters.push(node);
            return node;
          };
          const stop = AudioBufferSourceNode.prototype.stop;
          AudioBufferSourceNode.prototype.stop = function(...args) {
            if (this.loop) window.stoppedLoops++;
            return stop.apply(this, args);
          };
        })()""")
        self.home()
        self.page.locator("#locationButton").click()
        self.page.wait_for_function("waterFilters.some(f => f.type === 'lowpass' && f.frequency.value === 840)")
        self.page.locator('[data-water="lava"]').click()
        self.page.wait_for_function("waterFilters.some(f => f.type === 'lowpass' && f.frequency.value === 280)")
        self.assertEqual(self.page.evaluate("stoppedLoops"), 1)
        self.page.locator("#profileButton").click()
        self.page.locator("#settingWater").uncheck()
        self.assertEqual(self.page.evaluate("stoppedLoops"), 2)

    def test_sound_reaches_audio_graph_only_while_enabled(self):
        self.context.add_init_script("""(() => {
          window.testAudio = { tones:0, noise:0 };
          for (const [name, counter] of [['OscillatorNode','tones'],['AudioBufferSourceNode','noise']]) {
            const proto = window[name].prototype;
            const start = proto.start;
            proto.start = function(...args) { window.testAudio[counter]++; return start.apply(this,args); };
          }
        })()""")
        self.home()
        self.page.locator("#actionButton").click()
        self.page.wait_for_selector('#scene[data-state="reeling"]')
        self.assertGreaterEqual(self.page.evaluate("testAudio.tones"), 2)
        self.assertGreaterEqual(self.page.evaluate("testAudio.noise"), 2)
        self.land_fish()
        self.page.locator("#audioButton").click()
        previous = self.page.evaluate("({...testAudio})")
        self.page.locator("#actionButton").click()
        self.land_fish()
        self.assertEqual(self.page.evaluate("testAudio"), previous)


if __name__ == "__main__":
    unittest.main()
