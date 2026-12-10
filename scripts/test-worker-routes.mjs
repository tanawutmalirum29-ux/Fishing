import assert from "node:assert/strict";
import { fishPortrait } from "../js/portraits.js";

// Exercise actual local Wrangler asset routing, not the Python web server.
// This catches a root request becoming a file download on Safari.
const base = process.env.WORKER_TEST_URL || "http://127.0.0.1:8787";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForWorker() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      await fetch(base + "/", { redirect: "manual", signal: AbortSignal.timeout(1500) });
      return;
    } catch {
      await sleep(1000);
    }
  }
  throw new Error("Wrangler server did not start at " + base);
}

async function html(path, options = {}) {
  const response = await fetch(base + path, {
    redirect: "follow",
    headers: { "Cache-Control": "no-cache", ...(options.headers || {}) },
    ...options
  });
  assert.equal(response.status, 200, path + " must render (not download)");
  const type = response.headers.get("content-type") || "";
  assert.match(type, /^text\/html(?:;|$)/i, path + " content-type");
  const disposition = response.headers.get("content-disposition") || "";
  assert.doesNotMatch(disposition, /attachment/i, path + " content-disposition");
  if (options.method !== "HEAD") {
    const markup = await response.text();
    assert.match(markup, /<!doctype html>/i, path + " must be an HTML document");
    assert.match(markup, /<script[^>]+type="module"/i, path + " must load the game module");
  }
  console.log("OK", path, response.status, type);
}

await waitForWorker();
// All five screens must live in one HTML document (not four separately booted apps).
const shell = await (await fetch(base + "/index.html")).text();
for (const view of ["shop", "storage", "museum", "tournament"]) {
  assert.ok(shell.includes('id="screen-' + view + '"'),
    "The app shell must embed the " + view + " template");
}
assert.ok(shell.includes('src="./js/spa.js"'), "The SPA router must boot the app");
for (const [path, view] of [["/shop.html","shop"], ["/storage.html","storage"], ["/museum.html","museum"],
                            ["/tournament.html","tournament"]]) {
  const legacy = await (await fetch(base + path)).text();
  assert.ok(legacy.includes("index.html#" + view), path + " must preserve old bookmarks");
}

for (const path of ["/", "/", "/index.html", "/shop", "/shop.html", "/storage", "/storage.html",
                    "/museum", "/museum.html", "/tournament", "/tournament.html"]) {
  await html(path);
}
await html("/", { method: "HEAD" });
for (const [name, mime] of [
  ["/favicon.ico", "image/x-icon"],
  ["/favicon-32.png", "image/png"],
  ["/apple-touch-icon.png", "image/png"]
]) {
  const r = await fetch(base + name);
  assert.equal(r.status, 200, name);
  assert.ok((await r.arrayBuffer()).byteLength > 200, name + " must not be empty");
  assert.ok((r.headers.get("content-type") || "").includes(mime) ||
    (name.endsWith(".ico") && (r.headers.get("content-type") || "").includes("image/vnd.microsoft.icon")),
    name + " must be an icon, not HTML");
  assert.doesNotMatch(r.headers.get("content-disposition") || "", /attachment/i);
}
const portrait = fishPortrait({ name: "ปลาสิงโตทะเล", location: "sea" });
assert.match(portrait, /^sea-96-[0-9a-f]{12}$/);
const fishPath = "/assets/fish/" + portrait + ".webp";
const fishCache = await fetch(base + fishPath);
assert.match(fishCache.headers.get("cache-control") || "", /max-age=3600/,
  "Unchanged artwork should be cached on return visits");
const fish = await fetch(base + fishPath);
assert.equal(fish.status, 200);
assert.match(fish.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
assert.doesNotMatch(fish.headers.get("content-disposition") || "", /attachment/i);
assert.ok((await fish.arrayBuffer()).byteLength > 100);
// Check the new Deep Sea art through the deployed-style static asset router.
for (const [name, id] of [["ปลาหัวใส", 305], ["ปลากระเบนดำ", 312], ["อสูรผู้ยิ่งใหญ่แห่งหลุมดำใต้สมุทร", 340]]) {
  const slug = fishPortrait({ name, location: "deepsea" });
  assert.match(slug, new RegExp("^deepsea-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must decode from a real asset");
}
// Check Sky Realm portraits and their content-versioned URLs.
for (const [name, id] of [["ปลาปีกลม", 458], ["ปลาพายุหมุน", 489], ["มหานกจักรวาลฟ้าสวรรค์", 519]]) {
  const slug = fishPortrait({ name, location: "skyrealm" });
  assert.match(slug, new RegExp("^skyrealm-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check Lava portraits and their content-versioned URLs.
for (const [name, id] of [["ปลาหินลาวา", 152], ["ปลาดาวไฟ", 154], ["ปลานกเพลิงบรรพกาล", 205], ["เพลิงจักรวาลอมตะ", 226]]) {
  const slug = fishPortrait({ name, location: "lava" });
  assert.match(slug, new RegExp("^lava-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check Candyland portraits and their content-versioned URLs.
for (const [name, id] of [["ปลาเยลลี่",227],["ปลาทอฟฟี่",228],["ปลาบัตเตอร์ครีม",230],["ปลาลูกอมหมุน",231],["ปลาชิ้นเค้ก",232],["ปลาสตรอเบอร์รี่นม",234],["ปลาช็อกชิพ",237],["ปลาสปริงเคิล",239],["ปลาบราวนี่",241],["ปลาคัพเค้ก",243],["ปลาสายไหม",244],["ปลาเคลือบน้ำตาล",245],["ปลาน้ำเชื่อมสายรุ้ง",247],["ปลาลูกกวาดเปรี้ยว",248],["ปลาบราวนี่ช็อกโก",249],["ปลามาการอง",251],["ปลาสตรอเบอร์รี่ทาร์ต",252],["ปลาฟองนมน้ำตาล",253],["ปลาขนมปังไส้ครีม",255],["ปลาซอฟต์เซอร์วิส",256],["ปลาน้ำผึ้งทอง",257],["ปลาฟรุ๊ตเค้ก",258],["ปลากัมมี่แบร์",260],["ปลาดาร์กช็อกโก้",261],["ปลาช็อกโก้คริสตัล",262],["ปลาครีมสดเรืองแสง",264],["ปลาฟองน้ำช็อกโก",265],["ปลาคัพเค้กยักษ์",266],["ปลาช็อกโกแลตไฟ",268],["ปลาลูกกวาดสายรุ้ง",269],["ปลาช็อกโกแลตเพลิง",270],["ปลาน้ำแข็งไอศกรีม",272],["ปลาซอสช็อกพ่นไฟ",273],["ปลาน้ำแข็งวานิลลา",275],["ปลาช็อกโกมาร",276],["ปลาราชาคัพเค้ก",278],["มังกรลูกกวาด",279],["ปลาวิญญาณน้ำผึ้ง",282],["ปลาวิญญาณน้ำเชื่อม",284],["ปลายูนิไอศครีม",287],["ปลาช็อกโกแลตจักรวาล",288],["ปลาจักรวาลวานิลลา",293],["ปลาน้ำหวานศักดิ์สิทธิ์",297],["ลูกกวาดอันเป็นนิรันดร์",298],["จิตหวานอันเป็นนิรันดร์",299]]) {
  const slug = fishPortrait({ name, location: "candyland" });
  assert.match(slug, new RegExp("^candyland-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Superseded artwork must not survive as a reachable static asset.
for (const oldPath of ["/assets/fish/tilapia.webp", "/assets/fish/lionfish.webp", "/assets/fish/luminous-eye.webp", "/assets/fish/barreleye.webp", "/assets/fish/cosmic-abyssal-black-hole-beast.webp", "/assets/fish/cosmic-dormant-abyss-beast.webp", "/assets/fish/wind-wing.webp", "/assets/fish/feather-fish.webp", "/assets/fish/cosmic-celestial-sky-deity.webp", "/assets/fish/cosmic-celestial-sky-bird.webp", "/assets/fish/magma.webp", "/assets/fish/fire-star.webp", "/assets/fish/lava-needletail.webp", "/assets/fish/cosmic-eternal-fire-king.webp", "/assets/fish/cosmic-immortal-flame.webp", "/assets/fish/jelly-fish.webp", "/assets/fish/candy-koi.webp", "/assets/fish/cake-slice.webp", "/assets/fish/cosmic-eternal-candy.webp", "/assets/fish/cosmic-eternal-sweet-spirit.webp"]) {
  const old = await fetch(base + oldPath);
  assert.equal(old.status, 404, oldPath + " must be retired");
}
const unknown = await fetch(base + "/there-is-no-such-page-or-file");
assert.equal(unknown.status, 404, "Unknown paths must not download or become the home page");
console.log("Worker HTML / reload / MIME / missing path checks passed.");
