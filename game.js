import { fishPortrait } from "./js/portraits.js";
import { activeBuff, CAST_COST, fishAt, hitsByRarity, rarityKeys, RETRY_COST, rollFish, sceneUrl, waterById } from "./js/locations.js";
import { autoSellEligible, changeSave, claimTimeBonus, game, pay, priceOf, recordCatch, saveReady, xpForLevel } from "./js/save.js";
import { progressCatch } from "./js/progression.js";
import { card, coin, esc, fishArt, icon, num, rarityLabel } from "./js/art.js";
import { setHabitat, sound, unlockAudio } from "./js/audio.js";
import { initUI, panel, reducedMotion, showFish, toast } from "./js/ui.js";
import { chooseLocation, guide, showHelp, showQuests, updateTimers } from "./js/dock.js";

import { poseRod } from "./js/rod.js";

const $ = id => document.getElementById(id);
const scene = $("scene");
const button = $("actionButton");
let locationId = waterById(localStorage.getItem("lastLocation")).id;
let phase = "ready";
let hooked = null;
let hits = 0;
let required = 0;
let pos = 0, travel = 0, target = 0, width = 0;
let frame = 0, lastTick = 0;
let landedXP = 0;
let landedAutoSale = 0;
let stageTimer = 0;
let sceneSelection = 0;
// Keep the existing scene visible until the next real background is loaded
// and decoded. Never replace a playable scene with a blank image during fetch.
const pendingScenes = new Map();
function preloadScene(id) {
  const source = sceneUrl(id);
  if (pendingScenes.has(source)) return pendingScenes.get(source);
  const image = new Image();
  const promise = new Promise((resolve, reject) => {
    image.onload = () => {
      const ready = image.decode ? image.decode().catch(() => {}) : Promise.resolve();
      Promise.resolve(ready).then(resolve);
    };
    image.onerror = () => reject(new Error("Could not load the fishing location artwork"));
    image.src = source;
  }).finally(() => pendingScenes.delete(source));
  pendingScenes.set(source, promise);
  return promise;
}
const idle = () => ["ready","caught","escaped"].includes(phase);

function setPhase(next) {
  phase = next;
  scene.dataset.state = next;
  poseRod(next);
  $("locationButton").disabled = !idle();
  $("meter").hidden = next !== "reeling";
  $("hits").hidden = next !== "reeling";
  $("retryButton").hidden = next !== "escaped";
  $("catchReveal").hidden = next !== "caught";
  button.disabled = !idle() && next !== "reeling";
  let title, hint;
  switch (next) {
    case "paying":
    case "casting": title = "กำลังเหวี่ยงเบ็ด"; hint = "สายเบ็ดกำลังลอยลงน้ำ"; break;
    case "waiting": title = "รอปลากินเบ็ด"; hint = "คอยดูทุ่นบนผิวน้ำ"; break;
    case "reeling": title = "ปลากินเบ็ดแล้ว!"; hint = "กดเมื่อเข็มอยู่ในแถบลายสีเขียว"; break;
    case "landing": title = "กำลังดึงปลาขึ้นฝั่ง"; hint = "เก็บปลาลงคลัง"; break;
    case "caught": title = "จับปลาได้แล้ว"; hint = landedAutoSale > 0
      ? `ขาย ${esc(hooked.name)} อัตโนมัติ · +${num(landedAutoSale)} G · +${num(landedXP)} XP`
      : `เก็บ ${esc(hooked.name)} เข้าคลัง · +${num(landedXP)} XP`; break;
    case "escaped": title = "ปลาหลุดไปแล้ว"; hint = `${esc(hooked.name)} หลุดจากเบ็ด ลองเหวี่ยงอีกครั้งได้เลย`; break;
    default: title = "พร้อมเหวี่ยงเบ็ด"; hint = 'กด <kbd>Space</kbd> หรือแตะปุ่มเพื่อเหวี่ยงเบ็ด';
  }
  $("phaseTitle").textContent = title;
  $("phaseHint").innerHTML = hint;
  $("liveCast").textContent = next === "caught" ? `${title} ${hooked.name} ${num(hooked.weight)} กก.` : title;
  if (idle()) {
    button.innerHTML = `${icon("water")} เหวี่ยงเบ็ด <span class="cast-price">${coin} ${CAST_COST} G</span>`;
  } else if (next === "reeling") {
    button.innerHTML = `${icon("bullseye")} เย่อปลา <kbd>Space</kbd>`;
  } else {
    button.innerHTML = `${icon("water")} ${next === "waiting" ? "รอทุ่นจม" : "กำลังตกปลา"}`;
  }
  if (next === "escaped") {
    $("retryButton").innerHTML = `${icon("arrow-repeat")} เย่อปลาตัวเดิม · ${num(RETRY_COST)} G`;
    $("retryButton").disabled = game.money < RETRY_COST;
  }
}
function splash(big = false) {
  if (reducedMotion()) return;
  const layer = $("splashLayer");
  const count = document.documentElement.dataset.motion === "medium" ? 5 : big ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    const angle = Math.PI * (0.10 + 0.80 * i / Math.max(1, count-1));
    const length = (big ? 45 : 23) + Math.random() * 22;
    p.style.setProperty("--dx", `${Math.cos(angle)*length}px`);
    p.style.setProperty("--dy", `${-Math.sin(angle)*length}px`);
    layer.append(p);
    p.addEventListener("animationend", () => p.remove(), {once:true});
    setTimeout(() => p.remove(), 800);
  }
}
function shiftZone() {
  width = Math.max(0.16, 0.27 - rarityKeys.indexOf(hooked.rarity)*0.016);
  const run = 0.92 - width;
  target = 0.04 + Math.random()*run;
  if (hits && pos >= target && pos <= target+width) target = 0.04 + ((target - 0.04 + 0.5*run) % run);
  $("zone").style.left = `${target*100}%`;
  $("zone").style.width = `${width*100}%`;
}
function updateHits() {
  $("hits").innerHTML = Array.from({length:required}, (_,i) => `<i${i < hits ? ' class="done"' : ""}></i>`).join("");
  $("hits").setAttribute("aria-label", `สำเร็จ ${hits} จาก ${required} จังหวะ`);
}
function animate(t) {
  if (phase !== "reeling") return;
  if (document.body.dataset.page === "game" && !$("clubDialog").open && !document.hidden) {
    const dt = Math.min((t-lastTick)/1000, 0.05);
    travel = (travel + dt * hooked.barSpeed / 560) % 2;
    pos = travel <= 1 ? travel : 2-travel;
    $("needle").style.left = `${pos*100}%`;
  }
  lastTick = t;
  frame = requestAnimationFrame(animate);
}
function bite() {
  setPhase("reeling");
  hits = 0; required = hitsByRarity[hooked.rarity] || 2;
  pos = 0; travel = 0; lastTick = performance.now();
  $("needle").style.left = "0";
  shiftZone(); updateHits(); splash(); sound("bite");
  frame = requestAnimationFrame(animate);
}
async function cast(retry = false) {
  if (!idle() || (retry && phase !== "escaped")) return;
  const previous = phase;
  setPhase("paying");
  const cost = retry ? RETRY_COST : CAST_COST;
  if (!await pay(cost)) {
    setPhase(previous);
    $("phaseHint").innerHTML = `ต้องใช้ ${num(cost)} G · <a href="#storage">ขายปลาในคลัง</a> หรือรอรับโบนัสในชั่วโมงคู่`;
    toast(`เงินยังไม่พอสำหรับรอบนี้ ต้องใช้ ${num(cost)} G`);
    return;
  }
  if (!retry) hooked = rollFish(locationId);
  setPhase("casting"); sound("cast");
  stageTimer = setTimeout(() => {
    setPhase("waiting"); splash(); sound("splash");
    stageTimer = setTimeout(bite, 550 + Math.random()*400);
  }, reducedMotion() ? 120 : 580);
}
async function reel() {
  if (phase !== "reeling") return;
  if (pos < target - 0.008 || pos > target+width+0.008) {
    cancelAnimationFrame(frame);
    setPhase("escaped"); splash(true); sound("escape");
    return;
  }
  hits++; updateHits(); poseRod("reeling", hits/required); sound("reel", hits); splash();
  if (hits < required) {
    shiftZone();
    $("liveCast").textContent = `เย่อสำเร็จ ${hits} จาก ${required} จังหวะ`;
    return;
  }
  cancelAnimationFrame(frame);
  setPhase("landing");
  const completed = await changeSave(state => {
    // Decide using the latest saved preference, including other-tab changes.
    landedAutoSale = autoSellEligible(state.autoSell, hooked.rarity) ? priceOf(hooked) : 0;
    landedXP = recordCatch(state, hooked);
    return progressCatch(state, hooked);
  });
  $("catchReveal").innerHTML = `${fishPortrait(hooked) ? `<div class="landed-art">${fishArt(hooked, true)}</div>` : ""}<div><span class="catch-label">${icon("check-circle")} ${landedAutoSale > 0 ? "ขายอัตโนมัติ" : "จับได้แล้ว"}</span>
    <strong>${esc(hooked.name)}</strong><span>${rarityLabel(hooked.rarity)} · ${num(hooked.weight)} กก.${hooked.status !== "ธรรมดา" ? " · " + esc(hooked.status) : ""}</span></div>`;
  setPhase("caught"); splash(true); sound("catch", rarityKeys.indexOf(hooked.rarity));
  if (completed) { sound("reward"); toast(`ทำภารกิจสำเร็จ ${num(completed)} รายการ รับรางวัลแล้ว`); }
}
function act() {
  unlockAudio();
  if (phase === "reeling") reel(); else if (idle()) cast();
}
async function changeLocation(id) {
  if (!idle()) return;
  const chosen = waterById(id).id;
  if (chosen === locationId) return;
  const sequence = ++sceneSelection;
  $("locationButton").disabled = true;
  $("buffButton").disabled = true;
  try {
    await preloadScene(chosen);
    // A cast or a newer request won the race: preserve the active scene.
    if (sequence !== sceneSelection || !idle()) return;
    locationId = chosen;
    hooked = null;
    localStorage.setItem("lastLocation", locationId);
    setPhase("ready");
    renderWater();
    sound("travel");
  } catch (error) {
    if (sequence === sceneSelection) toast("โหลดภาพสถานที่ไม่สำเร็จ กรุณาลองอีกครั้ง");
    console.warn("Location scene load failed", error);
  } finally {
    if (sequence === sceneSelection) {
      $("locationButton").disabled = !idle();
      $("buffButton").disabled = !idle();
    }
  }
}
function renderWater() {
  setHabitat(locationId);
  const water = waterById(locationId);
  $("waterName").textContent = water.name;
  $("waterType").textContent = water.habitat;
  $("sceneImage").src = sceneUrl(locationId);
  const fish = fishAt(locationId);
  const illustrated = fish.filter(f => fishPortrait({ ...f, location:locationId }));
  const picks = ["common","rare","epic","legendary"].map(rarity => illustrated.find(f => f.rarity === rarity)).filter(Boolean);
  const previews = [...new Set([...picks, ...illustrated])].slice(0,4);
  $("teasers").innerHTML = previews.length
    ? previews.map(f => card({ ...f, location:locationId }, "", "", true)).join("")
    : '<p class="empty-text">ยังไม่มีภาพปลาประจำแหล่งน้ำนี้</p>';
  $("waterCount").textContent = num(fish.length) + " ชนิด";
}
function renderBook() {
  $("levelDisplay").textContent = `เลเวล ${num(game.currentLevel)}`;
  $("xpDisplay").textContent = `${num(game.currentXP)} / ${num(xpForLevel(game.currentLevel))} XP`;
  $("xpBar").max = xpForLevel(game.currentLevel); $("xpBar").value = game.currentXP;
  $("statCaught").textContent = num(game.totalCasts.value) + " ตัว";
  $("statWeight").textContent = num(game.totalWeight.value) + " กก.";
  $("statRecord").textContent = game.heaviestFish.value ? num(game.heaviestFish.value.weight) + " กก." : "—";
  $("statRecord").title = game.heaviestFish.value?.name || "";
  if (phase === "escaped") $("retryButton").disabled = game.money < RETRY_COST;
}
function showRecent() {
  const rows = game.recentCatches.length ? game.recentCatches.map((f,i) => `<button data-recent="${i}" class="catch-row">
    <span class="row-art">${fishArt(f)}</span><b>${esc(f.name)}</b>${rarityLabel(f.rarity)}<span class="push">${num(f.weight)} กก.</span></button>`).join("") :
    `<div class="empty-recent">${icon("basket2")} <span>ปลาตัวแรกที่จับได้จะปรากฏที่นี่</span></div>`;
  panel("ปลาที่เพิ่งจับได้", `<div id="recentList">${rows}</div>`);
  $("recentList").onclick = e => {
    const btn = e.target.closest("[data-recent]");
    if (btn) showFish(game.recentCatches[Number(btn.dataset.recent)], showRecent);
  };
}
function renderBuff() {
  const buff = activeBuff();
  const el = $("buffButton");
  el.hidden = !buff;
  if (buff) {
    const time = `${Math.floor(buff.seconds/60)}:${String(buff.seconds%60).padStart(2,"0")}`;
    el.setAttribute("aria-label", `โบนัสปลาหายากที่${buff.water.name} เหลือ ${time}`);
    el.title = el.getAttribute("aria-label");
    el.innerHTML = `${icon("lightning-charge")} <span class="buff-name">โบนัสปลาหายาก · ${esc(buff.water.name)}</span><small>${time}</small>`;
    el.disabled = !idle();
  }
}

initUI();
await saveReady;
// If the player last visited a location other than the river, keep the river
// splash art until the real saved scene is decoded instead of flashing blank.
if (locationId !== "river") {
  try {
    await preloadScene(locationId);
  } catch (error) {
    locationId = "river";
    localStorage.setItem("lastLocation", locationId);
    console.warn("Restored scene missing; using river background", error);
  }
}
renderWater(); renderBook(); renderBuff(); setPhase("ready");
button.onclick = act;
$("retryButton").onclick = () => cast(true);
$("helpButton").onclick = showHelp;
$("locationButton").onclick = () => chooseLocation(locationId, changeLocation);
$("buffButton").onclick = () => chooseLocation(locationId, changeLocation);
$("guideButton").onclick = () => guide(locationId);
$("questButton").onclick = showQuests;
$("recentButton").onclick = showRecent;
$("teasers").onclick = e => {
  const btn = e.target.closest("[data-species]");
  if (btn) showFish({ ...fishAt(locationId).find(f => f.name === btn.dataset.species), location:locationId });
};
document.addEventListener("keydown", e => {
  if (document.body.dataset.page !== "game" || e.code !== "Space" || e.altKey || e.ctrlKey || e.metaKey || $("clubDialog").open) return;
  if (e.target.closest("a,input,select,textarea,[contenteditable],button") && e.target !== button) return;
  e.preventDefault();
  if (!e.repeat) act();
});
document.addEventListener("club-save", renderBook);
window.addEventListener("pagehide", () => {
  if (!idle()) { clearTimeout(stageTimer); cancelAnimationFrame(frame); setPhase("ready"); }
});
setInterval(() => { renderBuff(); updateTimers(); }, 1000);
const initialGift = await claimTimeBonus();
if (initialGift > 0) $("walletAmount").parentElement.title = `รวมโบนัสเวลา ${num(initialGift)} G`;
setInterval(async () => { const amount = await claimTimeBonus(); if (amount) toast(`ได้รับโบนัสเวลา ${num(amount)} G`); }, 60000);
