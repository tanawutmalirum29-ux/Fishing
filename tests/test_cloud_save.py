"""Exercise the production account and save logic without a real Google account."""
import json
import os
import re
import threading
import unittest
from functools import partial
from http.server import ThreadingHTTPServer

from playwright.sync_api import expect, sync_playwright
from test_spa import ROOT, StaticGame


SDK = {
    "firebase-app.js": "export const initializeApp = config => config;",
    "firebase-auth.js": """
        const user = {uid:'angler', displayName:'Angler', email:'angler@example.test'};
        export const getAuth = () => ({currentUser:localStorage.testUser ? user : null});
        export const onAuthStateChanged = (auth, callback) => {
          auth.changed = callback;
          callback(auth.currentUser);
        };
        export class GoogleAuthProvider {}
        export async function signInWithPopup(auth) {
          localStorage.testUser = user.uid;
          auth.changed(auth.currentUser = user);
        }
        export async function signOut(auth) {
          localStorage.removeItem('testUser');
          auth.changed(auth.currentUser = null);
        }
    """,
    "firebase-firestore-lite.js": """
        export const getFirestore = () => ({});
        export const doc = (db, collection, uid) => collection + '/' + uid;
        export const serverTimestamp = () => Date.now();
        export async function getDoc(ref) {
          if (window.offline) throw new Error('offline');
          const data = JSON.parse(localStorage.getItem(ref));
          return { exists: () => !!data, data: () => data };
        }
        export const runTransaction = (db, update) => update({
          get: getDoc,
          set: (ref, value) => localStorage.setItem(ref, JSON.stringify(value))
        });
    """,
}


class CloudSave(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticGame, directory=str(ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/index.html#shop"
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
        self.page = self.browser.new_page(viewport={"width": 360, "height": 800})
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def open_account(self, enabled=True):
        config = {k: "test" if enabled else "" for k in ("apiKey", "authDomain", "projectId", "appId")}
        source = re.sub(r"const FIREBASE_CONFIG = \{.*?\};", "const FIREBASE_CONFIG = " +
                        json.dumps(config) + ";", (ROOT / "auth.js").read_text(), flags=re.S)
        self.page.route("**/auth.js", lambda route: route.fulfill(body=source, content_type="text/javascript"))
        self.page.route("https://www.gstatic.com/firebasejs/**", lambda route: route.fulfill(
            body=SDK[route.request.url.split("/")[-1]], content_type="text/javascript",
            headers={"access-control-allow-origin": "*"}))
        self.page.goto(self.url)
        self.page.locator("#guestPlay").click()
        self.page.locator("#profileButton").click()
        expect(self.page.locator("#googleLoginBtn")).to_be_in_viewport()
        expect(self.page.locator("#googleLoginBtn")).to_be_enabled()

    def cloud(self):
        return self.page.evaluate("JSON.parse(localStorage.getItem('gameSaves/angler'))")

    def test_large_cloud_save_is_compressed_and_restored(self):
        self.open_account()
        self.page.evaluate("""async () => {
          const {changeSave} = await import('./js/save.js');
          await changeSave(s=>{
            s.inventory=Array.from({length:5000},(_,i)=>({id:'fish'+i,name:"ปลานิล",
              weight:12+i/100,status:"ธรรมดา",rarity:"common",hp:90,
              fishingSnapshot:{rod:'bamboo',lure:'wood',location:'river',startedAt:i}}));
            s.pinnedFish="ปลานิล";
            s.journal.companions.mist=2;
          });
        }""")
        self.login()
        first = self.cloud()
        self.assertTrue(first["data"].startswith("cc-gzip-1:"))
        self.assertLess(len(first["data"]), 900000)
        expect(self.page.locator(".cloud-meter")).to_contain_text("/ 900 KB")
        self.page.evaluate("""() => {
          localStorage.removeItem('club.cloud.test');
          localStorage.removeItem('club.saveMode');
          localStorage.removeItem('gameData');
        }""")
        self.page.reload()
        self.page.once("dialog",lambda dialog: dialog.accept())
        with self.page.expect_navigation():
            self.page.locator("#useCloud").click()
        self.page.wait_for_function("window.gameAuth?.state === 'synced'")
        state = self.page.evaluate("JSON.parse(localStorage.gameData)")
        self.assertEqual(len(state["inventory"]), 5000)
        self.assertEqual(state["inventory"][-1]["fishingSnapshot"]["startedAt"], 4999)
        self.assertEqual(state["pinnedFish"], "ปลานิล")
        self.assertEqual(state["journal"]["companions"]["mist"], 2)

    def test_first_visit_guest_is_remembered_and_can_login_later(self):
        self.page.goto(self.url)
        guest = self.page.get_by_role("button", name="เข้าเล่นแบบผู้เล่นชั่วคราว")
        expect(guest).to_be_visible()
        self.page.evaluate("document.fonts.ready")
        for width, height in [(280,653), (320,480), (360,800), (568,320), (1280,720)]:
            with self.subTest(size=(width,height)):
                self.page.set_viewport_size({"width": width, "height": height})
                expect(guest).to_be_in_viewport(ratio=1)
                expect(self.page.locator("#googleLoginBtn")).to_be_in_viewport(ratio=1)
                self.assertTrue(self.page.locator("#dialogBody").evaluate(
                    "el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1"))
        player = self.page.evaluate("JSON.parse(localStorage.gameData).playerId")
        guest.click()
        self.page.reload()
        self.page.locator("#profileButton").click()
        expect(self.page.locator("#googleLoginBtn")).to_be_visible()
        self.assertEqual(player,self.page.evaluate("JSON.parse(localStorage.gameData).playerId"))
        self.assertEqual(self.page.evaluate("localStorage['club.saveMode']"),"guest")

    def test_worker_login_first_save_restore_and_sign_out(self):
        state = {"user":None,"save":None}
        endpoints = []

        def auth(route):
            path = route.request.url.split("/api/auth/")[1].split("?")[0]
            endpoints.append(path)
            if path == "session":
                return route.fulfill(json={"enabled":True,"user":state["user"]})
            if path == "google":
                state["user"] = {"username":"Cast","uid":"account-a","email":"a@example.test"}
                # WebKit cannot synthesize a 303 via Playwright routing.
                return route.fulfill(content_type="text/html",
                                     body='<script>location.replace("/?login=ok#shop")</script>')
            if path == "logout":
                state["user"] = None
                return route.fulfill(json={"ok":True})
            self.assertEqual(path,"save")
            self.assertEqual(route.request.headers["x-cast-account"],"account-a")
            if route.request.method == "GET":
                return route.fulfill(body=json.dumps(state["save"]), content_type="application/json")
            self.assertEqual(route.request.method,"PUT")
            payload = route.request.post_data_json
            self.assertEqual(payload["expected"], (state["save"] or {}).get("revision",0))
            state["save"] = {"revision":payload["expected"]+1, "data":payload["data"]}
            return route.fulfill(json={"revision":state["save"]["revision"]})

        self.page.route("**/api/auth/**",auth)
        self.page.goto(self.url)
        self.page.locator("#googleLoginBtn").click()
        self.page.wait_for_function("window.gameAuth?.state === 'synced'")
        expect(self.page.locator("#clubDialog")).not_to_be_visible()
        self.assertNotIn("login=", self.page.url)
        self.assertIn("google",endpoints)
        first = json.loads(state["save"]["data"])["progress"]
        self.page.evaluate("""() => {
          localStorage.removeItem('club.cloud.worker');
          localStorage.removeItem('club.saveMode');
          localStorage.removeItem('gameData');
        }""")
        self.page.reload()
        self.page.once("dialog",lambda dialog: dialog.accept())
        with self.page.expect_navigation():
            self.page.locator("#useCloud").click()
        self.page.locator("#profileButton").click()
        expect(self.page.locator(".google-user")).to_have_text("a@example.test")
        self.assertEqual(first["playerId"], self.page.evaluate("JSON.parse(localStorage.gameData).playerId"))
        self.page.locator("#logoutBtn").click()
        expect(self.page.locator("#googleLoginBtn")).to_be_visible()
        self.assertIsNone(state["user"])

    def login(self):
        self.page.locator("#googleLoginBtn").click()
        expect(self.page.locator("#cloudSave")).to_have_attribute("data-state", "synced")
        expect(self.page.locator(".google-user")).to_have_text("angler@example.test")

    def test_google_button_before_configuration(self):
        self.open_account(enabled=False)
        self.page.locator("#googleLoginBtn").click()
        expect(self.page.locator("#authStatus")).to_contain_text("ในเครื่อง")
        self.assertIsNone(self.cloud())
        self.assertTrue(self.page.evaluate("!!JSON.parse(localStorage.gameData).playerId"))

    def test_upload_auto_save_offline_retry_and_logout(self):
        self.open_account()
        self.page.evaluate("""async () => {
          localStorage.setItem('club.rank.guest','private');
          const {changeSave} = await import('./js/save.js');
          await changeSave(s => {
            s.money = 3456;
            s.onlineRank = {now: 1};
            s.rankPending = {ticket:'private'};
          });
        }""")
        self.login()
        first = self.cloud()
        self.assertEqual(first["revision"], 1)
        self.assertEqual(json.loads(first["data"])["progress"]["money"], 3456)
        for key in ["private", "rankPending", "onlineRank", "pendingFishing"]:
            self.assertNotIn(key, first["data"])
        self.page.evaluate("async () => (await import('./js/save.js')).changeSave(s => s.money += 12)")
        self.page.wait_for_function("JSON.parse(localStorage['gameSaves/angler']).revision === 2")
        self.page.evaluate("window.offline = true")
        self.page.locator("#syncCloud").click()
        expect(self.page.locator("#cloudSave")).to_have_attribute("data-state", "error")
        self.page.evaluate("window.offline = false")
        self.page.locator("#syncCloud").click()
        expect(self.page.locator("#cloudSave")).to_have_attribute("data-state", "synced")
        self.page.locator("#logoutBtn").click()
        expect(self.page.locator("#googleLoginBtn")).to_be_visible()
        self.page.evaluate("async () => (await import('./js/save.js')).changeSave(s => s.money = 5678)")
        self.assertEqual(json.loads(self.cloud()["data"])["progress"]["money"], 3468)
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.gameData).money"), 5678)

    def test_second_device_must_choose_and_restore_preserves_gift(self):
        self.open_account()
        self.page.evaluate("""async () => {
          const {claimAdminGift, savePlayerProfile} = await import('./js/save.js');
          await claimAdminGift({available:true, season:0});
          await savePlayerProfile('นักตกปลา','cat','cosmic');
        }""")
        self.login()
        first = self.cloud()
        self.page.evaluate("""() => {
          localStorage.removeItem('club.cloud.test');
          localStorage.removeItem('gameData');
        }""")
        self.page.reload()
        self.page.locator("#profileButton").click()
        expect(self.page.locator("#useCloud")).to_be_visible()
        self.assertEqual(first, self.cloud())
        self.page.once("dialog", lambda d: d.dismiss())
        self.page.locator("#useCloud").click()
        self.assertFalse(self.page.evaluate("!!JSON.parse(localStorage.gameData).adminGift"))
        self.page.once("dialog", lambda d: d.accept())
        with self.page.expect_navigation():
            self.page.locator("#useCloud").click()
        expect(self.page.locator("#profileButton")).to_be_visible()
        restored = self.page.evaluate("JSON.parse(localStorage.gameData)")
        self.assertTrue(restored["adminGift"]["received"])
        self.assertEqual(restored["anglerProfile"]["frame"], "cosmic")
        self.assertEqual(restored["tackle"], json.loads(first["data"])["progress"]["tackle"])

    def test_other_account_and_invalid_cloud_do_not_replace_local_save(self):
        self.open_account()
        self.page.evaluate("""() => {
          localStorage['club.cloud.test'] = JSON.stringify({uid:'another-account', revision:3});
        }""")
        self.page.locator("#googleLoginBtn").click()
        expect(self.page.locator("#useDevice")).to_be_visible()
        expect(self.page.locator("#useCloud")).to_have_count(0)
        self.assertIsNone(self.cloud())
        self.page.locator("#logoutBtn").click()
        before = self.page.evaluate("JSON.parse(localStorage.gameData).playerId")
        self.page.evaluate("""() => {
          localStorage['gameSaves/angler'] = JSON.stringify({schema:1, revision:1, data:'{}'});
        }""")
        self.page.locator("#googleLoginBtn").click()
        expect(self.page.locator("#cloudSave")).to_have_attribute("data-state", "error")
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.gameData).playerId"), before)
        self.assertEqual(self.cloud()["data"], "{}")

    def test_transaction_checks_newer_remote_revision_before_writing(self):
        self.open_account()
        self.login()
        self.page.evaluate("""async () => {
          const remote = JSON.parse(localStorage['gameSaves/angler']);
          remote.revision++;
          const save = JSON.parse(remote.data);
          save.progress.money = 9876;
          remote.data = JSON.stringify(save);
          localStorage['gameSaves/angler'] = JSON.stringify(remote);
          await (await import('./js/save.js')).changeSave(s => s.money = 5001);
        }""")
        expect(self.page.locator("#useDevice")).to_be_visible()
        self.assertEqual(json.loads(self.cloud()["data"])["progress"]["money"], 9876)
        self.page.once("dialog", lambda d: d.accept())
        self.page.locator("#useDevice").click()
        expect(self.page.locator("#cloudSave")).to_have_attribute("data-state", "synced")
        self.assertEqual(self.cloud()["revision"], 3)
        self.assertEqual(json.loads(self.cloud()["data"])["progress"]["money"], 5001)
