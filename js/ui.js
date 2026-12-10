import "../auth.js";
import { game, xpForLevel } from "./save.js";
import { speciesByName, waterById } from "./locationตกปลา.js";
import { coin, esc, fishArt, icon, num, rarityLabel } from "./art.js";
import { settings, setAudio, sound } from "./audio.js";

const $ = id => document.getElementById(id);
let backAction, toastTimer;
const nav = [
  ["game","index.html","water","ท่าตกปลา"],
  ["storage","storageตกปลา.html","backpack2","คลังปลา"],
  ["museum","museumตกปลา.html","journal-bookmark","พิพิธภัณฑ์"]
];
function setMotion() {
  const stored = localStorage.getItem("graphicsMode");
  document.documentElement.dataset.motion = stored || "system";
}
export function reducedMotion() {
  return document.documentElement.dataset.motion === "low" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export function initUI() {
  setMotion();
  const page = document.body.dataset.page;
  $("clubHeader").innerHTML = `<div class="bar-inner">
    <a href="./index.html" class="brand" aria-label="Cast Club ท่าตกปลา"><span class="brand-icon"><img src="./assets/ui/bobber.png" alt=""></span><span>CAST CLUB</span></a>
    <nav aria-label="เมนูหลัก">${nav.map(([id, href, glyph, name]) => `<a href="./${href}"${page === id ? ' aria-current="page"' : ""}>${icon(glyph)} ${name}</a>`).join("")}</nav>
    <div class="account-tools"><span class="wallet">${coin}<span id="walletAmount">0</span><small>G</small></span>
      <button id="audioButton" class="icon-btn round-tool"></button>
      <button id="profileButton" class="avatar" aria-label="โปรไฟล์และการตั้งค่า"><img src="./assets/ui/angler.png" alt=""></button>
    </div></div>`;
  $("clubFooter").innerHTML = `<div class="foot-inner"><span>${icon("water")} Cast Club</span><span>${icon("check-circle")} บันทึกเกมบนอุปกรณ์นี้</span></div>`;
  document.body.insertAdjacentHTML("beforeend", `<dialog id="clubDialog" aria-labelledby="dialogTitle">
    <div class="dialog-frame"><div class="dialog-head"><button id="dialogBack" class="icon-btn" aria-label="ย้อนกลับ" hidden>${icon("arrow-left")}</button>
    <h2 id="dialogTitle"></h2><button class="icon-btn close-btn" id="dialogClose" aria-label="ปิด">${icon("x-lg")}</button></div><div id="dialogBody"></div></div></dialog>
    <p id="clubToast" class="toast" role="status" hidden></p><p id="authStatus" class="toast" role="status" hidden></p>`);
  $("dialogClose").onclick = closePanel;
  $("dialogBack").onclick = () => backAction?.();
  $("clubDialog").addEventListener("click", e => { if (e.target === $("clubDialog")) closePanel(); });
  $("clubDialog").addEventListener("close", () => {
    document.body.classList.remove("dialog-open");
    document.dispatchEvent(new Event("club-panel-close"));
  });
  $("audioButton").onclick = () => {
    setAudio("enabled", !settings().enabled);
    if (settings().enabled) sound("bite");
  };
  $("profileButton").onclick = profile;
  document.addEventListener("club-profile", () => { if ($("profileName")) profile(); });
  document.addEventListener("club-save", updateWallet);
  document.addEventListener("club-audio", updateAudio);
  updateWallet();
  updateAudio();
}
function updateWallet() { $("walletAmount").textContent = num(game.money); }
function updateAudio() {
  const { enabled } = settings();
  const button = $("audioButton");
  button.innerHTML = icon(enabled ? "volume-up" : "volume-mute");
  button.title = button.ariaLabel = enabled ? "ปิดเสียงเกม" : "เปิดเสียงเกม";
  button.setAttribute("aria-pressed", String(enabled));
}
export function toast(message) {
  clearTimeout(toastTimer);
  const el = $("clubToast");
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
}
export function panel(title, html, { wide = false, back = null } = {}) {
  const dialog = $("clubDialog");
  backAction = back;
  $("dialogBack").hidden = !back;
  $("dialogTitle").textContent = title;
  $("dialogBody").onclick = null;
  $("dialogBody").innerHTML = html;
  dialog.classList.toggle("wide", wide);
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("dialog-open");
  $("dialogBody").scrollTop = 0;
  $("dialogClose").focus({preventScroll:true});
  return $("dialogBody");
}
export function closePanel() { $("clubDialog").close(); }
export function showFish(fish, back = null) {
  const species = speciesByName.get(fish.name) || {};
  const water = waterById(fish.location || species.location);
  const entry = game.museum[fish.name];
  const rows = [
    ["แหล่งน้ำ",water.name],
    ...(fish.weight != null ? [["น้ำหนัก", num(fish.weight) + " กก."], ["สถานะ",fish.status || "ธรรมดา"]] : []),
    ...(species.minWeight != null ? [["น้ำหนักพื้นฐาน",`${num(species.minWeight)}–${num(species.maxWeight)} กก.`]] : []),
    ["จับได้แล้ว",num(entry?.count) + " ตัว"],
    ...(entry ? [["สถิติหนักสุด",num(entry.heaviest) + " กก."]] : [])
  ];
  if (entry?.lastCaught && !Number.isNaN(Date.parse(entry.lastCaught))) {
    rows.push(["วันที่ทำสถิติ", new Date(entry.lastCaught).toLocaleDateString("th-TH", {day:"numeric",month:"long",year:"numeric"})]);
  }
  panel(fish.name, `<div class="detail-art art-pad ${esc(fish.rarity)}">${fishArt(fish, true)}</div>
    ${rarityLabel(fish.rarity)}<dl class="detail-list">${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`, {back});
}
function profile() {
  const { enabled, ambience, volume } = settings();
  const account = window.gameAuth;
  const name = account?.profile?.username || "นักตกปลารับเชิญ";
  const body = panel("โปรไฟล์และการตั้งค่า", `<div class="profile-heading"><img class="large-avatar" src="./assets/ui/angler.png" alt="">
    <div><h3 id="profileName">${esc(name)}</h3><small class="mono">${esc(game.playerId)}</small></div></div>
    <div class="level-line"><b>เลเวล ${num(game.currentLevel)}</b><small>${num(game.currentXP)} / ${num(xpForLevel(game.currentLevel))} XP</small></div>
    <progress value="${game.currentXP}" max="${xpForLevel(game.currentLevel)}" aria-label="ประสบการณ์"></progress>
    <dl class="detail-list"><div><dt>เงินในเกม</dt><dd>${num(game.money)} G</dd></div><div><dt>ชนิดที่ค้นพบ</dt><dd>${num(Object.keys(game.museum).length)} / ${num(speciesByName.size)}</dd></div>
    <div><dt>น้ำหนักรวม</dt><dd>${num(game.totalWeight.value)} กก.</dd></div><div><dt>ตัวที่หนักที่สุด</dt><dd>${game.heaviestFish.value ? esc(game.heaviestFish.value.name) + " · " + num(game.heaviestFish.value.weight) + " กก." : "—"}</dd></div></dl>
    <h3 class="subhead">เสียงและเอฟเฟกต์</h3>
    <label class="setting">เสียงเกม<input type="checkbox" id="settingSound" ${enabled ? "checked" : ""}></label>
    <label class="setting">เสียงน้ำรอบตัว<input type="checkbox" id="settingWater" ${ambience ? "checked" : ""}></label>
    <label class="setting">ความดัง<input type="range" id="settingVolume" min="0" max="100" value="${Math.round(volume*100)}"></label>
    <label class="setting">เอฟเฟกต์ภาพ<select id="settingMotion"><option value="system">ตามอุปกรณ์</option><option value="high">เต็มรูปแบบ</option><option value="medium">ปานกลาง</option><option value="low">ลดการเคลื่อนไหว</option></select></label>
    ${account?.isGoogleLoginEnabled ? `<button id="accountAction" class="soft-btn">${account.profile ? "ออกจากระบบ" : "เข้าสู่ระบบด้วย Google"}</button>` : ""}`);
  body.querySelector("#settingSound").onchange = e => setAudio("enabled", e.target.checked);
  body.querySelector("#settingWater").onchange = e => setAudio("ambience", e.target.checked);
  body.querySelector("#settingVolume").oninput = e => setAudio("volume", Number(e.target.value) / 100);
  $("settingMotion").value = document.documentElement.dataset.motion;
  $("settingMotion").onchange = e => {
    if (e.target.value === "system") localStorage.removeItem("graphicsMode");
    else localStorage.setItem("graphicsMode", e.target.value);
    setMotion();
  };
  if ($("accountAction")) $("accountAction").onclick = account.profile ? account.signOut : account.signInWithGoogle;
}
