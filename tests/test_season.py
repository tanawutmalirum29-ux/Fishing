"""Browser regressions for season rewards, equipped skins and ticketed catches."""
import json
import os
import threading
import unittest
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from player_context import guest_context

from play_battle import land_fish


ROOT = Path(__file__).resolve().parents[1]
MID_SEASON = datetime(2026, 12, 18, 12, tzinfo=timezone.utc)
# Use an odd hour to isolate the season payout from the game's even-hour gift.
NEXT_SEASON = datetime(2026, 12, 25, 1, 0, 1, tzinfo=timezone.utc)


class StaticGame(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class SeasonalFishing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticGame, directory=str(ROOT)))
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
        self.context = guest_context(self.browser, self.url, timezone_id="UTC", viewport={"width": 820, "height": 1180})
        self.errors = []
        self.context.on("page", lambda page: page.on("pageerror", lambda error: self.errors.append(str(error))))
        self.page = self.context.new_page()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def seed(self, data, now=MID_SEASON):
        self.context.add_init_script("""(() => {
          // Keep real requestAnimationFrame/performance/resize behavior;
          // only the saved season and timed gifts need a fixed wall clock.
          const NativeDate = Date, fixed = %s;
          function FixedDate(...args) {
            if (!new.target) return new NativeDate(fixed).toString();
            return new NativeDate(...(args.length ? args : [fixed]));
          }
          FixedDate.now = () => fixed;
          FixedDate.parse = NativeDate.parse;
          FixedDate.UTC = NativeDate.UTC;
          FixedDate.prototype = NativeDate.prototype;
          globalThis.Date = FixedDate;
          if (!/^https?:$/.test(location.protocol) || localStorage.getItem('season.test.seed')) return;
          localStorage.setItem('gameData', JSON.stringify(%s));
          localStorage.setItem('season.test.seed', '1');
        })()""" % (int(now.timestamp() * 1000), json.dumps(data, ensure_ascii=False)))

    def saved(self):
        return self.page.evaluate("JSON.parse(localStorage.gameData)")

    def land(self):
        land_fish(self.page)
        self.page.wait_for_function("JSON.parse(localStorage.gameData).totalCasts.value === 1")

    def test_saved_profile_on_two_tabs_and_standings(self):
        self.seed({"fishStatsVersion": 1, "heaviestFish": {"value": {"name": "ปลานิล", "weight": 8}},
                   "season": {"id": 0, "rp": 20000, "landed": 1, "reachedAt": int(MID_SEASON.timestamp() * 1000)}})
        page = self.page
        page.goto(self.url + "#tournament")
        other = self.context.new_page()
        other.goto(self.url)
        expect(other.locator("#profileButton")).to_be_visible()
        page.locator("#profileButton").click()
        page.locator("#editProfile").click()
        expect(page.locator('[data-portrait][data-locked="false"]')).to_have_count(4)
        page.locator('[data-portrait="penguin"]').click()
        page.locator('[data-portrait="tide"]').click()
        expect(page.locator("#profileFeedback")).to_contain_text("Poseidon")
        expect(page.locator('[data-portrait="penguin"]')).to_have_attribute("aria-pressed","true")
        page.locator('[aria-controls="frameGrid"]').click()
        expect(page.locator('[data-frame][data-locked="false"]')).to_have_count(2)
        page.locator('[data-frame="cosmic"]').click()
        expect(page.locator("#profileFeedback")).to_contain_text("0/400")
        expect(page.locator('[data-frame=""]')).to_have_attribute("aria-pressed", "true")
        for text in ["   ", "x"*21]:
            page.locator("#playerName").fill(text)
            page.locator("#saveProfile").click()
            expect(page.locator("#profileFeedback")).to_contain_text("1–20")
        page.locator("#playerName").fill("   ต้น   <ทะเล>  ")
        page.locator("#saveProfile").click()
        expect(page.locator("#profileName")).to_have_text("ต้น <ทะเล>")
        expect(other.locator("#profileButton img")).to_have_attribute("src", "./assets/profiles/penguin.svg")
        self.assertFalse(page.evaluate("async () => (await import('./js/save.js')).savePlayerProfile('X', 'tide')"))
        self.assertEqual(self.saved()["anglerProfile"], {"name":"ต้น <ทะเล>", "avatar":"penguin"})
        page.reload()
        expect(page.locator(".standing.self strong")).to_have_text("ต้น <ทะเล>")
        expect(page.locator(".standing.self img")).to_have_attribute("src", "./assets/profiles/penguin.svg")
        page.locator(".standing.self").click()
        expect(page.locator(".angler-view h3")).to_have_text("ต้น <ทะเล>")
        expect(page.locator(".angler-totals b").first).to_have_text("1 ตัว")
        expect(page.locator(".angler-record b")).to_have_text("8 กก.")
        expect(page.locator(".angler-rod .rarity")).to_have_text("เบ็ด · ธรรมดา")
        page.keyboard.press("Escape")
        page.locator("#profileButton").click()
        expect(page.locator("#profileName")).to_have_text("ต้น <ทะเล>")

    def test_legacy_gift_unlocks_all_frames_without_reopening_the_offer(self):
        receipt = {"received": True, "potionQuantity": 1000, "season": 0}
        self.seed({"adminGift": receipt, "anglerProfile": {"avatar": "penguin", "name": "ชาวเล"}})
        page = self.page
        requests = []
        page.on("request", lambda req: requests.append(req.url) if req.url.endswith("/api/gift") else None)
        page.set_viewport_size({"width": 320, "height": 480})
        page.goto(self.url + "#bag")
        page.locator("#profileButton").click()
        page.locator("#editProfile").click()
        page.locator('[aria-controls="frameGrid"]').click()
        expect(page.locator('[data-frame][data-locked="false"]')).to_have_count(8)
        for tier in ("common", "rare", "epic", "legendary", "mythical", "secret", "cosmic"):
            page.locator(f'[data-frame="{tier}"]').click()
            preview = page.locator(f'[data-frame-id="{tier}"] > #profilePreview')
            expect(preview).to_be_visible()
            self.assertTrue(preview.evaluate("""img => {
                const outer = img.parentElement.getBoundingClientRect(), face = img.getBoundingClientRect();
                return getComputedStyle(img.parentElement).backgroundImage.includes('/assets/frames/') &&
                    face.width >= outer.width * .7 && face.left > outer.left && face.right < outer.right &&
                    face.top > outer.top && face.bottom < outer.bottom;
            }"""))
        page.locator("#saveProfile").click()
        expect(page.locator('[data-frame-id="cosmic"] > #profilePortrait')).to_be_visible()
        page.reload()
        expect(page.locator('#profileButton [data-frame-id="cosmic"] img')).to_be_visible()
        self.assertEqual(self.saved()["adminGift"], receipt)
        self.assertEqual(requests, [])
        page.locator("#profileButton").click()
        page.locator("#editProfile").click()
        page.locator('[aria-controls="frameGrid"]').click()
        page.locator('[data-frame=""]').click()
        page.locator("#saveProfile").click()
        expect(page.locator('#profileButton [data-frame-id=""]')).to_be_visible()
        self.assertNotIn("frame", self.saved()["anglerProfile"])

    def test_skin_studio_fits_a_season_and_switches_rods_without_changing_tackle(self):
        tiers = ["rare", "epic", "legendary", "mythical", "secret", "cosmic"]
        rods = ["bamboo", "fiber", "titanium", "dragon", "abyss", "celestial", "cosmic"]
        skins = [{"key": f"{season}/{tier}", "tier": tier, "season": season}
                 for season in (0, -1) for tier in tiers]
        self.seed({"tackle": {"ownedRods": rods, "rod": "fiber", "skins": skins},
                   "rankWallet": {"shards": 3}})
        page = self.page
        page.goto(self.url + "#bag")
        page.locator("#bagSkins").click()
        expect(page.locator(".skin-grid .rarity svg")).to_have_count(6)
        for width, height in [(280, 653), (320, 480), (360, 360), (390, 844), (480, 320), (568, 320), (1280, 720)]:
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_function("""() => {
                const body = document.querySelector('#dialogBody');
                return body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1 &&
                    document.querySelector('#pearl').getBoundingClientRect().bottom <= innerHeight &&
                    [...body.querySelectorAll('.skin-card')].every(card => {
                        const art = card.querySelector('img').getBoundingClientRect();
                        const ribbon = card.querySelector('.rarity').getBoundingClientRect();
                        const rect = card.getBoundingClientRect();
                        return art.height > 10 && ribbon.left >= rect.left && ribbon.right <= rect.right;
                    });
            }""", timeout=5000)
        page.locator('[data-select-rod="cosmic"]').click()
        expect(page.locator("#skinRod")).to_have_value("cosmic")
        page.locator('[data-season-step="1"]').click()
        page.locator('[data-skin="-1/cosmic"]').click()
        expect(page.locator('[data-skin="-1/cosmic"]')).to_have_attribute("aria-pressed", "true")
        self.assertEqual(self.saved()["tackle"]["rod"], "fiber")
        self.assertEqual(self.saved()["tackle"]["skinByRod"], {"cosmic": "-1/cosmic"})
        page.locator('[data-season-step="-1"]').click()
        page.locator("#removeSkin").click()
        expect(page.locator("#removeSkin")).to_be_disabled()
        self.assertEqual(self.saved()["tackle"]["skinByRod"], {})
        page.locator("#pearl").click()
        expect(page.locator("#pearl")).to_be_disabled()
        self.assertTrue(self.saved()["rankWallet"]["pearl"])

    def test_public_profile_uses_selected_players_season_and_handles_old_rows(self):
        self.seed({"anglerProfile": {"name": "เจ้าของเครื่อง", "avatar": "diver"}})
        page = self.page
        # Two names and scores alike must still lead to different profiles.
        players = [
            {"place": 1, "name": "ต้น <ทะเล>", "avatar": "cat", "rp": 6030,
             "stats": {"landed": 542, "completed": 6, "rod": "carbon", "skin": None,
                       "heaviest": {"name": "ปลานิล", "weight": 7.8, "status": "ธรรมดา"}}},
            {"place": 2, "name": "ต้น <ทะเล>", "avatar": "penguin", "frame": "cosmic", "rp": 6030,
             "stats": {"landed": 417, "completed": 5, "rod": "titanium",
                       "skin": {"tier": "epic", "season": 1},
                       "heaviest": {"name": "ปลาปักเป้าธารา", "weight": 112.31, "status": "ทอง"}}},
            {"place": 3, "name": "W"*20, "avatar": "otter", "rp": 3800},
        ]
        page.route("**/api/rank/board", lambda route: route.fulfill(json={
            "now": int(MID_SEASON.timestamp()*1000), "place": 0, "cutoff": 0, "closed": [],
            "board": players, "season": {"id": 0, "rp": 0, "landed": 0, "rare": 0, "epic": 0, "species": []}
        }))
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(self.url + "#tournament")
        rows = page.locator("button.standing")
        expect(rows).to_have_count(3)
        rows.nth(1).locator('[data-frame-id="cosmic"] img').click()
        expect(page.locator("#dialogTitle")).to_have_text("อันดับ #2")
        expect(page.locator(".angler-view h3")).to_have_text("ต้น <ทะเล>")
        expect(page.locator('.angler-portrait [data-frame-id="cosmic"]')).to_be_visible()
        expect(page.locator(".angler-portrait img")).to_have_attribute("src","./assets/profiles/penguin.svg")
        expect(page.locator(".angler-stage")).to_contain_text("Poseidon")
        expect(page.locator(".angler-stage [role=img]")).to_have_attribute("aria-label","3 ดาวรุ้งติดปีก")
        expect(page.locator(".angler-totals b")).to_have_text(["417 ตัว", "5 / 6"])
        expect(page.locator(".angler-record strong")).to_have_text("ปลาปักเป้าธารา")
        expect(page.locator(".angler-record b")).to_have_text("112.31 กก.")
        expect(page.locator(".angler-record img")).to_be_visible()
        expect(page.locator(".angler-rod strong")).to_have_text("ไทเทเนียม")
        expect(page.locator(".angler-rod img")).to_have_attribute("src", "./assets/season/rod-epic.webp")
        expect(page.locator(".angler-rod img")).to_have_attribute("alt", "สกินจันทร์น้ำเงิน")
        expect(page.locator(".angler-rod .rarity")).to_have_text(["เบ็ด · มหากาพย์", "สกิน · มหากาพย์"])
        for width, height in [(280,653), (320,480), (568,320), (1024,588), (1180,680)]:
            page.set_viewport_size({"width":width, "height":height})
            page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            self.assertTrue(page.locator("#dialogBody").evaluate(
                "e => e.scrollWidth <= e.clientWidth+1 && e.scrollHeight <= e.clientHeight+1"), (width,height))
        expect(page.locator("#editProfile, #profileEditor")).to_have_count(0)
        page.keyboard.press("Escape")
        rows.first.focus()
        page.keyboard.press("Enter")
        expect(page.locator(".angler-totals b").first).to_have_text("542 ตัว")
        expect(page.locator(".angler-record b")).to_have_text("7.8 กก.")
        expect(page.locator(".angler-rod img")).to_have_attribute("src", "./assets/tackle/rod-carbon.webp")
        expect(page.locator(".angler-rod .rarity")).to_have_text("เบ็ด · หายาก")
        expect(page.locator(".angler-skin")).to_have_count(0)
        page.locator("#dialogClose").click()
        rows.last.locator("strong").click()
        expect(page.locator(".angler-view")).to_contain_text("ยังไม่มีสถิติ")
        expect(page.locator(".angler-stage [role=img]")).to_have_attribute("aria-label","2 ดาวทอง")
        for width, height in [(280,653), (568,320), (1180,680)]:
            page.set_viewport_size({"width":width, "height":height})
            self.assertTrue(page.locator("#dialogBody").evaluate("e => e.scrollWidth <= e.clientWidth+1"))
        self.assertEqual(self.saved()["anglerProfile"]["name"],"เจ้าของเครื่อง")
        page.keyboard.press("Escape")
        expect(page.locator("#standingTab")).to_have_attribute("aria-pressed","true")

    def test_rollover_pays_once_across_tabs_and_skin_equipment_persists(self):
        self.seed({"money": 100, "tackle": {"bait": 10, "rod": "cosmic", "ownedRods": ["bamboo", "fiber", "cosmic"]},
                   "season": {"id": 0, "rp": 20000, "landed": 500, "rare": 30, "epic": 10,
                              "species": ["ปลากระดี่"], "reachedAt": int(MID_SEASON.timestamp() * 1000)}}, NEXT_SEASON)
        self.page.goto(self.url + "tournament.html")
        expect(self.page.locator("#tourPoints")).to_have_text("0")
        state = self.saved()
        self.assertEqual(state["money"], 1000100)
        self.assertEqual(state["tackle"]["bait"], 2010)
        self.assertEqual(state["rankWallet"]["tickets"], 3)
        self.assertEqual(len(state["rankWallet"]["history"]), 1)
        self.assertEqual(state["tackle"]["skins"], [{"key": "0/cosmic", "tier": "cosmic", "season": 0, "rodId": "cosmic"}])
        other = self.context.new_page()
        other.goto(self.url + "index.html#tournament")
        expect(other.locator("#tourPoints")).to_have_text("0")
        self.page.reload()
        expect(self.page.locator("#skinCount")).to_have_text("1 ชิ้น")
        for key in ("money", "tackle", "rankWallet"):
            self.assertEqual(self.saved()[key], state[key])
        self.page.locator('[data-tab="history"]').click()
        expect(self.page.locator("#tourGrid")).to_contain_text("Poseidon")
        expect(self.page.locator("#tourGrid")).to_contain_text("รับแล้ว")
        expect(self.page.locator(".rank-loot img")).to_have_count(4)
        self.page.locator("#profileButton").click()
        self.page.locator("#editProfile").click()
        for prize in ("captain", "koi", "tide"):
            expect(self.page.locator(f'[data-portrait="{prize}"]')).to_have_attribute("data-locked", "false")
        self.page.locator("#dialogClose").click()
        self.page.locator("#skinDesk").click()
        expect(self.page.locator('[data-skin="0/cosmic"] .special-skin')).to_have_text("สกินพิเศษ · จักรวาล")
        self.page.locator('[data-skin="0/cosmic"]').click()
        expect(self.page.locator('[data-skin="0/cosmic"]')).to_have_attribute("aria-pressed", "true")
        self.page.keyboard.press("Escape")
        self.page.locator('nav a[href="#shop"]').click()
        expect(self.page.locator('[data-category="rod"] .rarity')).to_have_count(14)
        expect(self.page.locator('[data-product="cosmic"] .rarity')).to_have_text("จักรวาล")
        expect(self.page.locator('[data-product="cosmic"] .gear-art')).to_have_attribute("src", "./assets/season/rod-cosmic.webp")
        self.page.locator("#tryLoadout").click()
        expect(self.page.locator("#fitStats")).to_contain_text("+1,012%")
        expect(self.page.locator('[data-fit-art="rod"] img')).to_have_attribute("src", "./assets/season/rod-cosmic.webp")
        self.page.keyboard.press("Escape")
        self.page.reload()
        expect(self.page.locator("#tryLoadout")).to_be_visible()
        self.assertEqual(self.saved()["tackle"]["skinByRod"], {"cosmic": "0/cosmic"})

    def test_rank_cards_show_details_and_rod_locked_cosmetics(self):
        self.seed({"money": 1200,
                   "season": {"id": 0, "rp": 5500, "landed": 1, "rare": 1,
                              "epic": 0, "species": ["ปลากระดี่"],
                              "reachedAt": int(MID_SEASON.timestamp() * 1000)},
                   "tackle": {"bait": 10, "rod": "fiber",
                              "ownedRods": ["bamboo", "fiber", "cosmic"],
                              "skins": [{"key": "0/rare", "tier": "rare", "season": 0},
                                        {"key": "0/cosmic", "tier": "cosmic", "season": 0}],
                              "skinByRod": {"fiber": "0/cosmic"}}})
        self.page.goto(self.url + "tournament.html")
        expect(self.page.locator("#rankName")).to_have_text("Grandmaster")
        expect(self.page.locator("#rankStars [role=img]")).to_have_attribute("aria-label", "3 ดาวทอง")
        self.page.evaluate("async () => { const m = await import('./js/save.js'); await m.changeSave(()=>{}); }")
        self.assertEqual(self.saved()["tackle"]["skinByRod"], {})
        self.page.locator('[data-tab="rewards"]').click()
        expect(self.page.locator(".rank-choice")).to_have_count(8)
        expect(self.page.locator('.rank-choice img[alt="เงิน"]')).to_have_count(8)
        expect(self.page.locator('.rank-choice img[alt="เหยื่อ"]')).to_have_count(8)
        expect(self.page.locator('[data-rank="Bronze"] .rank-loot b')).to_have_text(["5,000", "25"])
        expect(self.page.locator('.rank-choice[aria-current="true"]')).to_have_count(1)
        expect(self.page.locator('[data-rank="Grandmaster"]')).to_have_attribute("aria-current", "true")
        expect(self.page.locator("#tourGrid")).to_have_attribute("data-single-page", "true")
        self.assertLessEqual(self.page.locator("#tourGrid").evaluate("e => e.scrollWidth-e.clientWidth"), 1)
        self.page.locator('[data-rank="Grandmaster"]').click()
        expect(self.page.locator("#rankDetails")).to_be_visible()
        expect(self.page.locator('[data-rank="Grandmaster"]')).to_have_attribute("aria-haspopup", "dialog")
        expect(self.page.locator(".rank-detail-crest")).to_contain_text("Grandmaster")
        expect(self.page.locator(".rank-star-step")).to_have_count(5)
        expect(self.page.locator('[data-star-type="gold"]')).to_have_count(5)
        expect(self.page.locator(".rank-payout")).to_have_count(1)
        expect(self.page.locator("#rankDetails")).to_contain_text("เฉพาะเบ็ดดราก้อน")
        expect(self.page.locator("#clubDialog[open] #rankDetails")).to_be_visible()
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.page.locator('[data-rank="Poseidon"]').click()
        expect(self.page.locator('[data-rank="Poseidon"]')).to_have_attribute("aria-haspopup", "dialog")
        expect(self.page.locator(".rank-star-step")).to_have_count(3)
        expect(self.page.locator('[data-star-type="rainbow"]')).to_have_count(3)
        expect(self.page.locator(".rank-payout")).to_have_count(3)
        expect(self.page.locator(".rank-payout img")).to_have_count(12)
        expect(self.page.locator(".rank-portraits img")).to_have_count(3)
        expect(self.page.locator(".rank-payout").first.locator("b")).to_have_text(["1,000,000", "2,000", "3"])
        expect(self.page.locator("#rankDetails")).to_contain_text("6,000 RP")
        for rank_band in ("21–100","6–20","1–5"):
            expect(self.page.locator("#rankDetails")).to_contain_text(rank_band)
        expect(self.page.locator("#rankDetails")).to_contain_text("ดาวขึ้นตามอันดับ")
        self.page.locator("#dialogClose").click()
        expect(self.page.locator("#rankDetails")).to_be_hidden()
        self.page.locator("#skinDesk").click()
        expect(self.page.locator('[data-skin="0/rare"]')).to_be_enabled()
        expect(self.page.locator('[data-skin="0/cosmic"]')).to_be_disabled()
        self.page.locator('[data-skin="0/rare"]').click()
        expect(self.page.locator('[data-skin="0/rare"]')).to_have_attribute("aria-pressed", "true")
        self.assertEqual(self.saved()["tackle"]["skinByRod"], {"fiber": "0/rare"})
        self.page.locator("#skinRod").select_option("cosmic")
        expect(self.page.locator('[data-skin="0/rare"]')).to_be_disabled()
        expect(self.page.locator('[data-skin="0/cosmic"]')).to_be_enabled()
        self.page.locator('[data-skin="0/cosmic"]').click()
        expect(self.page.locator('[data-skin="0/cosmic"]')).to_have_attribute("aria-pressed", "true")
        self.assertEqual(self.saved()["tackle"]["skinByRod"],
                         {"fiber": "0/rare", "cosmic": "0/cosmic"})

    def test_rift_reload_keeps_paid_attempt_and_awards_no_rank_points(self):
        self.seed({"money": 1500, "tackle": {"bait": 10, "rod": "fiber", "ownedRods": ["bamboo", "fiber"]},
                   "rankWallet": {"tickets": 3, "shards": 0, "history": []}})
        self.page.goto(self.url + "index.html#tournament")
        self.page.locator("#riftDoor").click()
        expect(self.page.locator("#openRift")).to_be_enabled()
        self.page.locator("#openRift").click()
        expect(self.page.locator("#waterName")).to_have_text("ห้วงสมุทรต้องห้าม")
        expect(self.page.locator("#actionButton")).to_be_enabled()
        self.assertEqual(self.saved()["rankWallet"]["tickets"], 0)
        self.assertEqual(self.saved()["rift"]["left"], 10)
        # A fitting preview opened from the rift must show the same location,
        # fixed rarity odds and free attempt cost as the next real cast.
        self.page.locator(".outfit-link").click()
        self.page.locator("#tryLoadout").click()
        expect(self.page.locator("#fitWater")).to_have_value("rift")
        expect(self.page.locator("#fitBuff")).to_be_disabled()
        expect(self.page.locator("#fitStats")).to_contain_text("ฟรี")
        expect(self.page.locator("#fitOdds")).to_contain_text("75.0000%")
        self.page.keyboard.press("Escape")
        self.page.locator('nav a[href="#game"]').click()
        self.page.locator("#actionButton").click()
        self.page.wait_for_function("JSON.parse(localStorage.gameData).rift.left === 9")
        before = self.saved()
        self.assertEqual(before["tackle"]["bait"], 10)
        self.page.reload()
        expect(self.page.locator("#scene")).to_have_attribute("data-state", "reeling", timeout=15000)
        resumed = self.saved()
        self.assertEqual(resumed["rift"]["attempt"]["id"], before["rift"]["attempt"]["id"])
        self.assertEqual(resumed["rift"]["attempt"]["fish"], before["rift"]["attempt"]["fish"])
        self.assertEqual(resumed["rift"]["left"], 9)
        self.assertEqual(resumed["rankWallet"]["tickets"], 0)
        self.land()
        caught = self.saved()
        self.assertEqual(caught["season"]["rp"], 0)
        self.assertEqual(caught["season"]["landed"], 0)
        self.assertEqual(caught["tackle"]["bait"], 10)
        self.assertEqual(caught["rift"]["left"], 9)
        self.assertIsNone(caught["rift"]["attempt"])
        self.assertEqual(caught["inventory"][0]["location"], "rift")
        self.assertGreater(caught["currentXP"] + caught["currentLevel"] - 1, 0)
        self.page.reload()
        expect(self.page.locator("#actionButton")).to_be_enabled()
        self.assertEqual(self.saved()["totalCasts"]["value"], 1)
        self.assertEqual(len(self.saved()["inventory"]), 1)
        self.assertEqual(self.saved()["rift"]["left"], 9)

    def test_auto_sold_catch_grants_rp_once_and_survives_reload(self):
        self.seed({"autoSell": {"enabled": True, "maxRarity": "cosmic"}})
        self.page.goto(self.url + "index.html")
        expect(self.page.locator("#actionButton")).to_be_enabled()
        self.page.locator("#actionButton").click()
        self.land()
        state = self.saved()
        self.assertEqual(state["inventory"], [])
        self.assertEqual(state["season"]["landed"], 1)
        fish = state["recentCatches"][0]
        rarity_rp = {"common": 5, "rare": 6, "epic": 8, "legendary": 12, "mythical": 15, "secret": 30, "cosmic": 45}
        status_rp = {"ธรรมดา": 0, "ทอง": 1, "มรกต": 2, "เพชร": 3, "คริสตัล": 4, "สายรุ้ง": 6}
        self.assertEqual(state["season"]["rp"], rarity_rp[fish["rarity"]] + status_rp[fish["status"]])
        self.assertEqual(state["museum"][fish["name"]]["count"], 1)
        self.page.reload()
        expect(self.page.locator("#actionButton")).to_be_enabled()
        self.assertEqual(self.saved()["season"], state["season"])
        self.assertEqual(self.saved()["totalCasts"]["value"], 1)


if __name__ == "__main__":
    unittest.main()
