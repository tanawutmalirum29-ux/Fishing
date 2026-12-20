"""Storage swaps, stale bulk offers and adventures in the running SPA."""
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from player_context import guest_context


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Expeditions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = str(Path(__file__).resolve().parents[1])
        cls.site = ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=root))
        cls.thread = threading.Thread(target=cls.site.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.site.server_port}/"
        cls.pw = sync_playwright().start()
        engine = os.getenv("BROWSER_ENGINE", "chromium")
        cls.browser = getattr(cls.pw, engine).launch(
            executable_path=os.getenv("CHROMIUM_EXECUTABLE") if engine == "chromium" else None
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.site.shutdown()
        cls.site.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = guest_context(self.browser, self.url, viewport={"width": 360, "height": 690})
        self.errors = []
        self.page = self.new_page()

    def new_page(self):
        page = self.context.new_page()
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.goto(self.url)
        expect(page.locator("#actionButton")).to_be_enabled()
        return page

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def test_inventory_spill_reload_and_restore(self):
        p = self.page
        p.evaluate("""async () => {
          const save = await import('./js/save.js');
          await save.changeSave(s=>{
            s.inventory=Array.from({length:10000},(_,i)=>({id:'fish'+i,name:'ปลานิล',
              rarity:'common',weight:5,location:'river',locked:i===9999,
              fishingSnapshot:{startedAt:i,location:'river',lure:'wood',rod:'bamboo',baitCost:1}}));
          });
        }""")
        self.assertTrue(p.evaluate("!!JSON.parse(localStorage.gameData).inventorySlot"))
        p.reload()
        expect(p.locator("#actionButton")).to_be_enabled()
        self.assertEqual(p.evaluate("""async () => {
          const save = await import('./js/save.js');
          const fish = JSON.parse(save.cloudSnapshot()).progress.inventory;
          return [fish.length,fish.at(-1).locked,fish.at(-1).fishingSnapshot.startedAt];
        }"""), [10000, True, 9999])
        p.click("#islandButton")
        p.click("#expeditionHub")
        p.click('[data-go="vault"]')
        p.click("#savePoint")
        expect(p.locator("#restorePoint")).to_be_enabled()
        p.evaluate("async()=> (await import('./js/save.js')).changeSave(s=>{s.inventory=[]})")
        self.assertEqual(p.evaluate("JSON.parse(localStorage.gameData).inventory"), [])
        p.on("dialog", lambda dialog: dialog.accept())
        with p.expect_navigation():
            p.click("#restorePoint")
        expect(p.locator("#actionButton")).to_be_enabled()
        self.assertEqual(p.evaluate("async()=> (await import('./js/save.js')).game.inventory.length"),10000)

    def test_missing_inventory_does_not_reset_progress(self):
        p = self.page
        p.evaluate("""async () => {
          const save = await import('./js/save.js');
          const vault = await import('./js/vault.js');
          await save.changeSave(s=>{s.money=32123});
          await vault.backup(save.game.playerId,save.cloudSnapshot());
          const raw=JSON.parse(localStorage.gameData);
          delete raw.inventory;
          raw.inventorySlot={key:'fish-a',id:'missing'};
          localStorage.gameData=JSON.stringify(raw);
        }""")
        p.once("dialog", lambda dialog: dialog.accept())
        p.reload()
        expect(p.locator("#actionButton")).to_be_enabled()
        self.assertEqual(p.evaluate("JSON.parse(localStorage.gameData).money"),32123)
        self.assertFalse(p.evaluate("!!JSON.parse(localStorage.gameData).inventorySlot"))

    def test_lock_after_offer_and_filter_protections(self):
        p, other = self.page, self.new_page()
        p.evaluate("""async () => {
          const save = await import('./js/save.js');
          await save.changeSave(s=>{
            s.inventory=[1,2].map(id=>({name:'ปลานิล',id:String(id),location:'river',weight:id,rarity:'common'}));
          });
        }""")
        p.goto(self.url+"#storage")
        p.click("#sellBatch")
        other.evaluate("async()=> (await import('./js/save.js')).lockFish('1',true)")
        p.click("#confirmSale")
        expect(p.locator(".fish-lock")).to_have_count(1)
        expect(p.locator(".fish-lock")).to_have_attribute("aria-pressed","true")
        expect(p.locator("#sellBatch")).to_be_disabled()
        p.click(".fish-lock")
        expect(p.locator("#sellBatch")).to_be_enabled()
        p.click("#autoSellButton")
        p.check("#autoSellEnabled")
        p.check("[data-protect=special]")
        p.click("#autoSellSave")
        expect(p.locator("#clubDialog")).not_to_be_visible()
        self.assertTrue(p.evaluate("JSON.parse(localStorage.gameData).autoSell.special"))

    def test_boat_art_and_free_practice(self):
        p = self.page
        p.click("#islandButton")
        p.click("#editIsland")
        p.click("[data-piece=bridge]")
        p.click("#landscapeEdit",position={"x":100,"y":80})
        p.click("#placePieces")
        p.click("#expeditionHub")
        p.click("[data-go=boat]")
        p.click("#upgradeBoat")
        expect(p.locator('[data-fight="trip"]').first).to_be_enabled()
        p.click("#dialogBack")
        p.click("[data-go=look]")
        p.click("[data-style=hair][data-index='2']")
        expect(p.locator("[data-style=hair][data-index='2']")).to_have_attribute("aria-pressed","true")
        p.reload()
        p.click("#helpButton")
        p.click("#practice")
        before = p.evaluate("JSON.parse(localStorage.gameData)")
        self.assertEqual(before["voyage"]["boat"],1)
        self.assertEqual(before["voyage"]["hair"],2)
        self.assertEqual(before["island"]["decor"][0]["type"],"bridge")
        p.evaluate("""async () => {
          const btn = document.querySelector('#duelPull');
          const track = document.querySelector('.duel-track');
          let holding = false;
          while (btn.isConnected) {
            const tension = Number(track.getAttribute('aria-valuenow'));
            const hold = tension < (holding ? 75 : 52);
            if (hold !== holding) {
              btn.dispatchEvent(new KeyboardEvent(hold ? 'keydown' : 'keyup',{code:'Space',bubbles:true}));
              holding = hold;
            }
            await new Promise(requestAnimationFrame);
          }
        }""")
        expect(p.locator(".duel strong")).to_contain_text("ฝึกสำเร็จ")
        after = p.evaluate("JSON.parse(localStorage.gameData)")
        for field in ["inventory","totalCasts","currentXP","voyage"]:
            self.assertEqual(before[field],after[field])
        self.assertEqual(before["tackle"]["bait"],after["tackle"]["bait"])
