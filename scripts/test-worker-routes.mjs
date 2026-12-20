import assert from "node:assert/strict";
import "./test-worker-auth.mjs";
import "./test-expeditions.mjs";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fishPortrait } from "../js/portraits.js";
import { riftSpecies } from "../js/rift.js";
import { gearImage, gearSets, mods, skinArt, skinLuck } from "../js/equipment.js";
import { frames, portraits, portraitSrc } from "../js/profiles.js";
import { potions } from "../js/items.js";
import { expeditionFish } from "../js/fish-data.js";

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
if (["localhost","127.0.0.1"].includes(new URL(base).hostname)) {
  const gift = await fetch(base + "/api/gift?THE_ADMIN=true");
  assert.equal(gift.status,200);
  assert.match(gift.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await gift.json(),{available:false});
  assert.equal((await fetch(base + "/api/gift",{method:"POST"})).status,405);
  const api = base + "/api/rank/";
  const key = crypto.randomUUID();
  const post = (action,body) => fetch(api + action,{
    method:"POST",headers:{"Content-Type":"application/json","Origin":new URL(base).origin},
    body:JSON.stringify(body)
  });
  assert.equal((await fetch(api + "board")).status,405);
  assert.equal((await post("board",{})).status,400);
  const result = await post("board",{key,rp:20000});
  assert.equal(result.status,200);
  assert.match(result.headers.get("cache-control"),/no-store/);
  const board = await result.json();
  assert.equal(board.place,0);
  assert.equal(board.season.rp,0);
  assert.ok(board.board.every(p => !p.self));
  const profile = await (await post("friends",{key,op:"publish",name:"ตัวอย่าง"})).json();
  assert.match(profile.code,/^[A-F0-9]{12}$/);
  assert.deepEqual(await (await post("friends",{key,op:"disable"})).json(),{code:null});
  const cast = await post("cast",{key,water:"river",rod:"bamboo",lure:"wood",mod:"shell"});
  assert.equal(cast.status,200);
  const {ticket} = await cast.json();
  assert.equal(ticket.gear.mod,"shell");
  assert.equal((await post("land",{key,proof:{ticket:ticket.id},rp:1000})).status,409);
  assert.equal((await (await post("board",{key})).json()).place,0);
  console.log("OK guest API, signed-out draws and rejected incomplete fights");
}
// All six screens share the same HTML document.
const shell = await (await fetch(base + "/index.html")).text();
const manifest = await fetch(base + "/version.json", {cache:"no-store"});
assert.equal(manifest.status,200);
assert.match(manifest.headers.get("content-type") || "", /application\/json/);
assert.match(manifest.headers.get("cache-control") || "", /no-store/);
const {version} = await manifest.json();
assert.match(version,/^[a-f0-9]{64}$/);
assert.ok(shell.includes('<meta name="game-build" content="' + version + '">'));
const refreshed = await (await fetch(base + "/?build=" + version)).text();
assert.ok(refreshed.includes('<meta name="game-build" content="' + version + '">'));
for (const view of ["shop", "bag", "storage", "museum", "tournament"]) {
  assert.ok(shell.includes('id="screen-' + view + '"'),
    "The app shell must embed the " + view + " template");
}
assert.ok(shell.includes('src="./js/spa.js"'), "The SPA router must boot the app");
for (const path of [
  "./assets/scenes/bag.webp", "./assets/ui/bag.webp",
  ...potions.map(p => gearImage("boost", p.id)),
  ...gearSets.flatMap(pair => [gearImage("rod",pair.rod), gearImage("lure",pair.lure)]),
  ...expeditionFish.map(f => "./assets/fish/" + fishPortrait(f) + ".webp")
]) {
  const response = await fetch(new URL(path,base));
  assert.equal(response.status,200,path);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, path);
}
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
  ...mods.map(mod => [gearImage("mod", mod.id).slice(1), "image/webp"]),
  ...frames.map(f => [`/assets/frames/${f.id}.svg`, "image/svg+xml"]),
  ...portraits.map(p => [portraitSrc(p.id).slice(1), p.id === "angler" ? "image/png" : "image/svg+xml"]),
  ["/assets/audio/harbor.mp3", "audio/mpeg"],
  ["/assets/season/rift-ticket.svg", "image/svg+xml"],
  ["/favicon.ico", "image/x-icon"],
  ["/favicon-32.png", "image/png"],
  ["/apple-touch-icon.png", "image/png"]
]) {
  const r = await fetch(base + name);
  assert.equal(r.status, 200, name);
  assert.ok((await r.arrayBuffer()).byteLength > 200, name + " must not be empty");
  assert.ok((r.headers.get("content-type") || "").includes(mime) ||
    (name.endsWith(".ico") && (r.headers.get("content-type") || "").includes("image/vnd.microsoft.icon")),
    name + " must have its expected MIME type");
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
// Check Ancient Sea portraits and their content-versioned URLs.
for (const [name, id] of [["ปลาฟอสซิลหางพัด",342],["ปลากระดูกแร่",343],["ปลาปีกหิน",344],["ปลาก้างหินยุคต้น",345],["ปลาหินชีวภาพ",347],["ปลาวงศ์โบราณ",348],["ปลาก้างยุคหิน",350],["ปลาหินซากดึก",351],["ปลาหางหินดึก",353],["ปลากะโหลกโบราณ",354],["ปลากระดูกโบราณ",355],["ปลาหัวเหล็ก",356],["ปลาหินผิวน้ำ",357],["ปลาฟอสซิลยังมีชีวิต",358],["ปลาครีบโบราณ",359],["ปลาซากยักษ์",360],["ปลาหนามแกรนิต",361],["ปลาครีบแร่",362],["ปลากระดูกวิญญาณ",363],["ปลาหัวหินเรืองแสง",364],["ปลาผีดึกดำบรรพ์",365],["งูทะเลโบราณ",366],["ปลาหุ้มเกราะหิน",367],["ปลาวาฬยุคแรก",368],["ปลาหนามกลายพันธุ์",369],["ปลากระเบนหินยุคโบราณ",370],["ปลาผีแร่โบราณ",371],["ปลามังกรหิน",372],["ปลาเกราะดำยุคแรก",373],["ปลากะโหลกเรืองแสง",374],["ฉลามหินอายุพันปี",375],["ปลามหายุคแรก",377],["สัตว์ทะเลยุคกำเนิด",378],["ปลาหัวภูผา",380],["อสูรทะเลฟอสซิล",381],["ปลาสูงสุดยุคอาร์คี",383],["อสูรโบราณใต้สมุทร",384],["เทพปลาฟอสซิล",387],["ปลาวิญญาณยุคแรก",389],["จักรพรรดิเกล็ดแร่",392],["ราชันย์แห่งคลื่นนิรันดร์",393],["ผู้เฝ้าประตูฟอสซิล",395],["มารทะเลดึกดำบรรพ์",397],["อาร์คแห่งก้นสมุทร",398],["อาร์คโบราณแห่งก้นสมุทร",399]]) {
  const slug = fishPortrait({ name, location: "ancientsea" });
  assert.match(slug, new RegExp("^ancientsea-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check every Bone Realm portrait and its content-versioned URL.
for (const [name, id] of [["ปลากระโหลก",400],["ปลาหนังกระดูก",401],["ปลาก้างสลาย",402],["ปลาซากเน่า",404],["ปลาผีจิ๋ว",405],["ปลาหัวกลวง",406],["ปลากระดูกฝุ่น",408],["ปลาวิญญาณเร่ร่อน",409],["ปลาดวงตาว่างเปล่า",411],["ปลาซากวิญญาณ",412],["ปลากะโหลกเขี้ยว",413],["ปลาน้ำตาวิญญาณ",414],["ปลาผู้รับสังเวย",415],["ปลาวงแหวนยมโลก",416],["ปลากระโหลกทมิฬ",417],["ปลาวิญญาณ",418],["ปลาสังเวยเงา",419],["ปลาผูกคำสาป",420],["ปลากะโหลกวิญญาณ",421],["ปลาน้ำตาคนตาย",422],["ปลานรกแตก",423],["ปลาหลุมศพดำ",424],["ปลาคำสาปพันปี",425],["ปลาผีคลั่ง",426],["ปลาผู้ร้องไห้ในความมืด",427],["ปลาผีเงา",428],["ปลาหมอกคำสาป",429],["ปลาชำระบาป",430],["ปลาผู้หลงนรก",431],["ปลากะโหลกสลัก",432],["ปลามัจจุราช",433],["ปลานรกเร้นลับ",435],["ปลาผีเฝ้าสุสาน",436],["ปลาจิตไร้กาย",438],["ปลาดวงวิญญาณพันปี",439],["ปลานรกกลางคืน",441],["อสูรแห่งขอบยมโลก",442],["ปลาผู้ปลุกคำสาป",445],["มังกรโครงกระดูก",447],["ปลานิรนามแห่งหลุมศพ",450],["ปลาคำสาปนิรันดร์",451],["ปลาผู้ดูดกลืนวิญญาณ",453],["ปลาวันสิ้นวิญญาณ",455],["ราชันย์แห่งความตายชั่วนิรันดร์",456],["เทพราชันย์แห่งความตาย",457]]) {
  const slug = fishPortrait({ name, location: "bonerealm" });
  assert.match(slug, new RegExp("^bonerealm-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check every Toxic Marsh portrait and its content-versioned URL.
for (const [name, id] of [["ปลาตาเดียวติดพิษ",520],["ปลาหางพิษ",521],["ปลาตะกั่ว",522],["ปลาหนามพิษ",523],["ปลาหมอกพิษ",525],["ปลาช้ำพิษ",526],["ปลาหางน้ำหนืด",528],["ปลาตุ่มหนอง",529],["ปลาควันพิษ",531],["ปลาฟองเน่า",532],["ปลาหางมากพิษ",533],["ปลากระตุ้นพิษ",534],["ปลาสูงพิษ",535],["ปลาพิษลมหายใจ",536],["ปลาหมาป่าเสียชีวิต",537],["ปลาหนามมรณะ",538],["ปลาพิษเขียวเรืองแสง",539],["ปลาควันพิษเข้มข้น",540],["ปลาต้นกำเนิดสารพิษ",541],["ปลาหนองร้าย",542],["ปลากลไกพิษ",543],["ปลาหมุนพิษ",544],["ปลาละลายพิษ",545],["ปลาพิษป่ารกร้าง",546],["ปลาสะสมพิษ",547],["ปลาเรืองแสง",548],["ปลาพิษสายฟ้า",549],["ปลามีพลังพิษ",550],["ปลาโลหะพิษ",551],["ปลาสารพิษ",552],["งูน้ำมีพิษ",553],["ปลาผีพิษ",554],["ปลาผสมพิษ",556],["ปลาเงามรณะ",557],["ปลาวิญญาณสารพิษ",559],["ปลาพิษย่อยสลาย",560],["อสูรโคลนพิษ",561],["ปลาบางพิษลึก",563],["จ้าวพิษหมอกดำ",566],["ปลาวิญญาณพิษลึก",568],["เจ้าแห่งพิษนิรันดร์",569],["ผู้ปล่อยพิษแห่งบึง",573],["บรรพชนสารพิษ",576],["วิญญาณพิษจักรวาล",577],["อสูรสารพิษนิรันดร์",578]]) {
  const slug = fishPortrait({ name, location: "toxicmarsh" });
  assert.match(slug, new RegExp("^toxicmarsh-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check every Frost Lake portrait and its content-versioned URL.
for (const [name, id] of [["ปลาน้ำแข็ง",579],["ปลาหิมะ",580],["ปลาผิวแข็ง",581],["ปลาน้ำแข็งจิ๋ว",583],["ปลาหิมะประกาย",584],["ปลาฝนหิมะ",586],["ปลาคลื่นน้ำแข็ง",587],["ปลาน้ำแข็งใส",589],["ปลาน้ำเย็นเฉียบ",590],["ปลาน้ำแข็งสีคราม",591],["ปลาคริสตัล",592],["ปลาหิมะพายุ",593],["ปลาน้ำแข็งขั้วโลกใต้",594],["ปลาหิมะสายฟ้า",595],["ปลาทะเลน้ำแข็ง",596],["ปลาน้ำแข็งจันทรา",597],["ปลาผงหิมะเก่า",598],["ปลาน้ำแข็งส่องแสง",599],["ปลาน้ำแข็งเหนือแสง",600],["ปลาหิมะโปร่งแสง",601],["ปลาหิมะพายุน้ำแข็ง",602],["ปลาวายุหนาว",603],["ปลาพายุหิมะ",604],["ปลาหิมะนิล",605],["ปลาภูเขาน้ำแข็ง",606],["ปลาพายุเงาน้ำแข็ง",607],["ปลาหิมะอัสนี",608],["ปลาวายุคราม",609],["ปลาภูติหิมะ",610],["ปลาน้ำแข็งดำ",611],["ปลามรสุมหิมะ",612],["ปลาน้ำแข็งสลายกาล",613],["ปลาภูตหิมะลับแล",615],["ปลาวายุหนาวเหน็บ",616],["ปลาน้ำแข็งยักษ์",618],["ปลาหมอกหิมะ",619],["มังกรน้ำแข็ง",620],["ปลาหิมะแห่งภูเขา",622],["ปลาหิมะเรืองเวทย์",625],["ปลาพายุน้ำแข็งอมตะ",627],["เจ้าน้ำแข็งแห่งเงานิ่ง",628],["ราชันย์แห่งน้ำแข็ง",632],["มังกรน้ำแข็งอมตะ",635],["มหานทีน้ำแข็งนิรันดร์",636],["มหามังกรน้ำแข็งแห่งกาลนิรันดร์",637]]) {
  const slug = fishPortrait({ name, location: "frostlake" });
  assert.match(slug, new RegExp("^frostlake-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check every Moon Crater portrait and its content-versioned URL.
for (const [name, id] of [["ปลาหางจันทร์",638],["ปลาจิ๋วดวงจันทร์",639],["ปลาจันทราน้อย",642],["ปลาคลื่นดวงจันทร์",644],["ปลาดาวจาง",647],["ปลาคราบดวงจันทร์",649],["ปลาวงโคจรเล็ก",650],["ปลาหยดแสงจันทร์",651],["ปลาดาวโคจร",654],["ปลาจักรวาลขนาดเล็ก",656],["ปลาระยิบดารา",657],["ปลาหลุมอุกกาบาต",659],["ปลาจันทราเรืองรอง",661],["ปลาคลื่นแม่เหล็ก",662],["ปลาร่องรอยดารา",664],["ปลาจักรวาลหมุนวน",666],["ปลาดาวเล็ก",668],["ปลาจักรวาลเล็ก",669],["ปลากระแสพลาสม่า",671],["ปลาดาวหาง",673],["ปลาดาวห่วงจักรวาล",674],["ปลาพลาสม่าดวงจันทร์",675],["ปลากระจายแสง",676],["ปลาสะท้อนแสงจันทร์",678],["ปลาดาวเรืองพลัง",679],["ปลาจันทราไฟฟ้า",680],["ปลาวงแหวน",681],["ปลาหมื่นดาว",683],["ปลาดาวมฤตยู",684],["ปลาผสมพลาสม่า",685],["ปลาดาวนิรันดร์",686],["ปลานักบุกเบิกดวงจันทร์",688],["ปลาราชันย์จักรวาล",690],["ปลาปริศนาพลาสม่า",692],["อสูรแห่งดวงจันทร์",694],["ปลาพลาสม่าพลังจักรวาล",696],["อสูรแห่งอวกาศ",697],["ปลาจักรวาลอสูร",700],["ปลามหาวงแหวน",703],["ปลาสถิตอวกาศ",706],["ผู้พิทักษ์ดวงจันทร์",707],["อสูรจักรวาลนิรันดร์",711],["จิตดวงจันทร์มืด",715],["แก่นจักรวาลจันทรา",716],["จิตจักรวาลแห่งดวงจันทร์",717]]) {
  const slug = fishPortrait({ name, location: "mooncrater" });
  assert.match(slug, new RegExp("^mooncrater-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  assert.ok((await response.arrayBuffer()).byteLength > 100, name + " must load a real asset");
}
// Check all 45 Ancient Clocktower portraits and content-addressed bytes.
for (const [name, id] of [["ปลากลไก",718],["ปลานาฬิกาทราย",719],["ปลารูปแบบเกียร์",720],["ปลานาฬิกาผลาญเวลา",723],["ปลาตัวจับเวลา",725],["ปลาฟันเฟืองสนิม",728],["ปลากระดิ่งนาฬิกา",730],["ปลาสะสมเวลา",732],["ปลาหมุนเกียร์เล็ก",734],["ปลานาทีสุดท้าย",737],["ปลาฟันเฟืองเรืองแสง",738],["ปลานาฬิกาเร่งรีบ",740],["ปลาตัวจับเวลาเร่ง",742],["ปลาน็อตหมุนไว",744],["ปลาหมุนจักรเวลา",746],["ปลาเกียร์ทอง",747],["ปลากลไกลอย",749],["ปลาวินาทีเดิน",751],["ปลากลไกแห่งชั่วโมง",753],["ปลาตัวจับเวลาโบราณ",755],["ปลากระแสเวลา",756],["ปลานาฬิกาผันผวน",757],["ปลาลูปเวลา",758],["ปลากลไกซ้อนซ่อน",760],["ปลาหลอกเวลา",761],["ปลากลไกเร่งกาล",762],["ปลาเวลา",763],["ปลาหมายเวลา",765],["ปลากลไกย้อนกาล",766],["ปลาหมุนเวลา",767],["ปลาวงล้อกาลนิรันดร์",768],["ปลาวงจรเวลา",770],["ปลาสะสมวินาที",772],["ปลาควบคุมมิติ",773],["ปลาหมุนฟองเวลา",775],["ปลาทรงกลไกเวลา",777],["ผู้พิทักษ์เวลา",778],["ปลากลไกพันปี",782],["ปลาหัวใจแห่งกลไก",785],["ปลาวิญญาณกลไก",789],["มหาปลากลไกนิรันดร์",790],["ปลาจักรนิรันดร",794],["ท่านผู้พิทักษ์แห่งเวลา",798],["จักรกลผู้ข้ามกาล",799],["จักรกลผู้ควบคุมกาลนิรันดร์",800]]) {
  const slug = fishPortrait({ name, location: "clocktower" });
  assert.match(slug, new RegExp("^clocktower-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.length > 100, name + " must load a real asset");
  assert.equal(bytes.toString("ascii", 12, 16), "VP8X", name);
  assert.ok(bytes[20] & 0x10, name + " must have alpha");
  assert.equal(bytes.readUIntLE(24, 3) + 1, 320, name + " width");
  assert.equal(bytes.readUIntLE(27, 3) + 1, 256, name + " height");
  const hash = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
  assert.equal(hash.slice(0, 12), slug.split("-").at(-1), name + " content-version mismatch");
}
// Check all 45 Dreamgrove portraits and content-addressed bytes.
for (const [name, id] of [["ปลาฝันใส",801],["ปลาสะท้อนใจ",802],["ปลาความคิด",803],["ปลาหยดหมอก",805],["ปลาสะกดจิต",807],["ปลาหมอกจาง",809],["ปลากระจ่างฝัน",812],["ปลาล่องเมฆฝัน",814],["ปลากระแสจิตจาง",816],["ปลาลมพรางใจ",818],["ปลาหลับสนิท",819],["ปลาหวาดฝัน",820],["ปลาดาวระยิบฝัน",821],["ปลาดาวหลับใหล",823],["ปลาห้วงฝัน",824],["ปลาดอกไม้ราตรี",825],["ปลาฝันสะท้อน",826],["ปลานาคราชฝัน",828],["ปลาหางดาวส่องฝัน",829],["ปลาพรายกระซิบ",830],["ปลาฝันสะท้อนลึก",831],["ปลาพลิ้วฝันหมุน",832],["ปลาทะเลจิต",833],["ปลามายาหลอน",834],["ปลากระซิบฝัน",835],["ปลาคลื่นสมอง",836],["ปลาม่านจิต",837],["ปลาลอยในจินตนาการ",838],["ปลาผีเสื้อกลางคืน",839],["ปลาผีเสื้อฝันจันทรา",880],["ปลาจิตบรรพกาล",840],["ปลาคลื่นจินตภาพ",841],["ปลาฝันนิรันดร์",843],["จิตเงาแห่งป่าฝัน",844],["ปลาวังวนฝัน",846],["ปลาฝันสุดขอบฟ้า",847],["มังกรหลับลึก",848],["ผู้แฝงในฝันซ้อน",850],["ผู้เฝ้าความฝัน",853],["จิตสำนึกฝันนิรันดร์",855],["เงาลับแห่งป่า",856],["ปลาทะเลสำนึกลึก",863],["ปลาสร้างฝัน",870],["ปลานักทอฝันแห่งจักวาล",871],["จิตสำนึกแห่งจักรวาลฝัน",872]]) {
  const slug = fishPortrait({ name, location: "dreamgrove" });
  assert.match(slug, new RegExp("^dreamgrove-" + id + "-[0-9a-f]{12}$"));
  const response = await fetch(base + "/assets/fish/" + slug + ".webp");
  assert.equal(response.status, 200, name);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.length > 100, name + " must load a real asset");
  assert.equal(bytes.toString("ascii", 12, 16), "VP8X", name);
  assert.ok(bytes[20] & 0x10, name + " must have alpha");
  assert.equal(bytes.readUIntLE(24, 3) + 1, 320, name + " width");
  assert.equal(bytes.readUIntLE(27, 3) + 1, 256, name + " height");
  const hash = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
  assert.equal(hash.slice(0, 12), slug.split("-").at(-1), name + " content-version mismatch");
}
// Exercise every new season asset through the real Worker asset handler.
// Comparing the response bytes also catches an HTML fallback at an image URL.
const seasonAssets = [
  ...riftSpecies.map(f => "assets/fish/" + fishPortrait(f) + ".webp"),
  ...Object.keys(skinLuck).map(tier => skinArt({tier}).replace(/^\.\//,"")),
  "assets/scenes/rank-season.webp", "assets/scenes/rift.webp"
];
assert.equal(new Set(seasonAssets).size, 14, "Six species, six skins and two scenes need distinct assets");
for (const path of seasonAssets) {
  const response = await fetch(base + "/" + path);
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("content-type") || "", /^image\/webp(?:;|$)/i, path);
  assert.doesNotMatch(response.headers.get("content-disposition") || "", /attachment/i, path);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.deepEqual(bytes, await readFile(new URL("../" + path, import.meta.url)), path + " must serve the shipped artwork");
  if (path.startsWith("assets/fish/")) {
    assert.equal(bytes.toString("ascii", 12, 16), "VP8X", path);
    assert.ok(bytes[20] & 0x10, path + " must have alpha");
    assert.equal(bytes.readUIntLE(24, 3) + 1, 320, path + " width");
    assert.equal(bytes.readUIntLE(27, 3) + 1, 256, path + " height");
  }
}
const badgePath = "assets/season/rank-badges.png";
const badges = await fetch(base + "/" + badgePath);
assert.equal(badges.status, 200, badgePath);
assert.match(badges.headers.get("content-type") || "", /^image\/png(?:;|$)/i, badgePath);
assert.deepEqual(Buffer.from(await badges.arrayBuffer()), await readFile(new URL("../" + badgePath, import.meta.url)), "Rank emblems must serve the shipped PNG");
// Superseded artwork must not survive as a reachable static asset.
for (const oldPath of ["/assets/fish/clear-dream.webp", "/assets/fish/mirror-heart.webp", "/assets/fish/cosmic-dream-weaver.webp", "/assets/fish/cosmic-dream-consciousness.webp", "/assets/fish/hourglass.webp", "/assets/fish/clockwork.webp", "/assets/fish/alarm-bell.webp", "/assets/fish/cosmic-time-traveler-engine.webp", "/assets/fish/cosmic-eternal-time-engine.webp", "/assets/fish/moonfish.webp", "/assets/fish/moonlight-drop.webp", "/assets/fish/little-orbit.webp", "/assets/fish/cosmic-lunar-core.webp", "/assets/fish/cosmic-lunar-spirit.webp", "/assets/fish/icefish.webp", "/assets/fish/block-ice.webp", "/assets/fish/snow-fish.webp", "/assets/fish/cosmic-eternal-ice-river.webp", "/assets/fish/cosmic-eternal-ice-dragon.webp", "/assets/fish/toxic-cyclops.webp", "/assets/fish/venom-tail.webp", "/assets/fish/cosmic-venom-spirit.webp", "/assets/fish/cosmic-eternal-toxin-beast.webp", "/assets/fish/skull-fish.webp", "/assets/fish/tiny-ghost.webp", "/assets/fish/cosmic-eternal-death-king.webp", "/assets/fish/cosmic-death-deity.webp", "/assets/fish/tilapia.webp", "/assets/fish/lionfish.webp", "/assets/fish/luminous-eye.webp", "/assets/fish/barreleye.webp", "/assets/fish/cosmic-abyssal-black-hole-beast.webp", "/assets/fish/cosmic-dormant-abyss-beast.webp", "/assets/fish/wind-wing.webp", "/assets/fish/feather-fish.webp", "/assets/fish/cosmic-celestial-sky-deity.webp", "/assets/fish/cosmic-celestial-sky-bird.webp", "/assets/fish/magma.webp", "/assets/fish/fire-star.webp", "/assets/fish/lava-needletail.webp", "/assets/fish/cosmic-eternal-fire-king.webp", "/assets/fish/cosmic-immortal-flame.webp", "/assets/fish/jelly-fish.webp", "/assets/fish/candy-koi.webp", "/assets/fish/cake-slice.webp", "/assets/fish/cosmic-eternal-candy.webp", "/assets/fish/cosmic-eternal-sweet-spirit.webp", "/assets/fish/fan-tail-fossil.webp", "/assets/fish/mineral-bone.webp", "/assets/fish/cosmic-seabed-ark.webp", "/assets/fish/cosmic-ancient-seabed-ark.webp"]) {
  const old = await fetch(base + oldPath);
  assert.equal(old.status, 404, oldPath + " must be retired");
}
const unknown = await fetch(base + "/there-is-no-such-page-or-file");
assert.equal(unknown.status, 404, "Unknown paths must not download or become the home page");
console.log("Worker HTML / reload / MIME / missing path checks passed.");
