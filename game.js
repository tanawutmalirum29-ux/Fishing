import { roomBusy, signalPhase } from "./js/room-ui.js";
import { refreshIsland, showIsland } from "./js/island-ui.js";
import { guide, guideDetail, showCollection, refreshGuide } from "./js/guide.js";
import { renderWeather, showWeather } from "./js/events.js";
import { collectionAt, hasCaught, isNewCatch, titleOf } from "./js/journal.js";
import { skies } from "./js/waters.js";
import { RIFT_ATTEMPTS, riftOpen, riftWater } from "./js/rift.js";
import { fishPortrait } from "./js/portraits.js";
import { fishHP, rodForCatch } from "./js/fish-rules.js";
import { buffSchedule, compareGuideFish, fishAt, rarities, rarityKeys, sceneUrl, speciesByName, waterById } from "./js/locations.js";
import { beginCast, openRift, changeSave, claimAdminGift, adminGiftPending, ADMIN_GIFT_POTIONS, claimTimeBonus, escapeCast, finishCast, game, saveReady, xpForLevel } from "./js/save.js";
import { progressCatch, quests } from "./js/progression.js";
import { baitRefillInterval, castBaitCost, RETRY_BAIT, baitLimit, equipped, gearImage, skinArt, skinHue } from "./js/equipment.js";
import { card, catchSummary, esc, fishArt, statusBanner, icon, newRibbon, num, rarityLabel } from "./js/art.js";
import { setHabitat, sound, unlockAudio } from "./js/audio.js";
import { initUI, closePanel, panel, reducedMotion, showFish, toast } from "./js/ui.js";
import { chooseLocation, showHelp, showQuests, updateTimers } from "./js/dock.js";

import { requestTicket, startRanking, submitCatch } from "./js/online.js";
import { advanceBattle, createBattle, rankedBattle, setPull } from "./js/battle.js";
import { battleView, resetBattleView } from "./js/battle-view.js";
import { poseRod, setRod } from "./js/rod.js";
import { showFitting } from "./js/shop.js";
import { activeBoosts, timeLeft, potions, discoveries, expeditionRewards } from "./js/items.js";
import { expeditionFish } from "./js/fish-data.js";

const $ = id => document.getElementById(id);
const scene = $("scene");
const button = $("actionButton");
let locationId = waterById(localStorage.getItem("lastLocation")).id;
if (locationId === riftWater.id && !riftOpen(game.rift)) locationId = "river";
const inRift = () => locationId === riftWater.id;
let phase = "ready";
let hooked = null;
let castGear = null;
let castAttempt = null, retryProof = null;
let castLifecycle = 0;
let changingScene = false;
let missingBait = 0, missingBaitRod = null;
let battle, renderBattle;
let pointer = null, key = null, captureSurface = null;
let escapeReason = "";
let frame = 0, lastTick = 0;
let landedRank = null;
let landedXP = 0, landedPerfectPercent = 0;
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
// Waiting and casting allow browsing; a bite locks all in-game navigation
// until the catch/escape transaction has finished.
export const fishingLocked = () => ["reeling","landing","escaping"].includes(phase);
function updateFishingLock() {
  const locked = fishingLocked();
  const previous = document.body.hasAttribute("data-fishing-locked");
  document.body.toggleAttribute("data-fishing-locked", locked);
  for (const node of document.querySelectorAll("#clubHeader,.title-actions,.dock-outfit,.dock-journal,.scene-toolbar,.dock-overlays")) {
    node.inert = locked;
  }
  if (locked && !previous) {
    closePanel();
    document.dispatchEvent(new Event("club-fishing-lock"));
  }
}
let phaseChangedAt = performance.now();
export function canReloadGame() {
  return idle() && !roomBusy() && !changingScene && !checkingGift && pointer === null && key === null
    && performance.now() - phaseChangedAt >= 1800;
}

function setPhase(next) {
  if (phase === "reeling" && next !== phase) {
    cancelAnimationFrame(frame);
    resetBattleView();
    releaseControls();
    battle = renderBattle = null;
  }
  if (phase !== next) phaseChangedAt = performance.now();
  phase = next;
  missingBait = 0;
  missingBaitRod = null;
  scene.dataset.state = next;
  signalPhase(next);
  if (next==="waiting") {
    const size = Math.min(1.8,.8+Math.log10(1+hooked.weight)*.22);
    scene.style.setProperty("--catch-size",size.toFixed(2));
  }
  updateFishingLock();
  $("fishBattleHud").hidden = next !== "reeling";
  renderOutfit();
  poseRod(next);
  $("locationButton").disabled = !idle() || changingScene;
  renderBuff();
  $("meter").hidden = next !== "reeling";
  $("catchProgress").hidden = next !== "reeling";
  $("retryButton").hidden = next !== "escaped";
  $("catchReveal").hidden = next !== "caught";
  button.disabled = !idle() && next !== "reeling";
  let title, hint;
  switch (next) {
    case "paying":
    case "casting": title = "กำลังเหวี่ยงเบ็ด"; hint = "สายเบ็ดกำลังลอยลงน้ำ"; break;
    case "waiting": title = "รอปลากินเบ็ด"; hint = "คอยดูทุ่นบนผิวน้ำ"; break;
    case "reeling": title = "ปลากินเบ็ดแล้ว!"; hint = "กดค้างเพื่อดึง · ปล่อยเพื่อผ่อน"; break;
    case "landing": title = "กำลังดึงปลาขึ้นฝั่ง"; hint = "เก็บปลาลงคลัง"; break;
    case "escaping": title = "ปลากำลังหลุด"; hint = "บันทึกผลการเย่อ"; break;
    case "caught":
      title = "จับปลาได้แล้ว";
      hint = (landedAutoSale > 0 ? `+${num(landedAutoSale)} G` : "เก็บเข้าคลังแล้ว") + ` · +${num(landedXP)} XP${landedPerfectPercent ? ` (+${landedPerfectPercent}%)` : ""}`;
      break;
    case "escaped":
      title = escapeReason || "ปลาหลุดไปแล้ว";
      hint = `${esc(hooked.name)} หลุดจากเบ็ด · ${fishHP(hooked) ? fishHP(hooked) + " HP" : "ปลาตาย"}`;
      break;
    default: title = "พร้อมเหวี่ยงเบ็ด"; hint = '<span class="cast-key"><kbd>Space</kbd> หรือแตะปุ่ม · </span>เมื่อปลากินเบ็ด กดค้างเพื่อดึง ปล่อยเพื่อผ่อนสาย';
  }
  if (next === "caught" && landedRank) {
    hint += ` · +${num(landedRank.direct)} RP`;
    if (landedRank.bonus) hint += ` · ภารกิจ +${num(landedRank.bonus)} RP`;
  }
  if (next === "caught" && !landedRank && !inRift() && game.onlineRank)
    hint += game.rankPending ? " · รอส่งคะแนน" : " · ไม่มี RP";
  $("phaseTitle").textContent = title;
  $("phaseHint").innerHTML = hint;
  $("liveCast").textContent = next === "caught" ? `${title} ${$("catchReveal").textContent} ${hint}` : title;
  if (idle()) {
    const closed = inRift() && !riftOpen(game.rift);
    button.dataset.riftClosed = String(closed);
    button.innerHTML = `${icon(closed ? "trophy" : "water")} ${closed ? "กลับหน้าฤดูกาล" : "เหวี่ยงเบ็ด"} <span class="cast-price">${castPrice(equipped(game.tackle).rod)}</span>`;
  } else if (next === "reeling") {
    button.innerHTML = `${icon("arrow-repeat")} <span id="pullLabel">กดค้างดึง</span> <kbd>Space</kbd>`;
  } else {
    button.innerHTML = `${icon("water")} ${next === "waiting" ? "รอทุ่นจม" : "กำลังตกปลา"}`;
  }
  if (next === "escaped") {
    renderRetry();
  }
}
function splash(big = false) {
  if (reducedMotion()) return;
  const layer = $("splashLayer");
  const size = Number(scene.style.getPropertyValue("--catch-size")) || 1;
  const count = document.documentElement.dataset.motion === "medium" ? 5 : Math.round(size*(big ? 16 : 9));
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    const angle = Math.PI * (0.10 + 0.80 * i / Math.max(1, count-1));
    const length = ((big ? 45 : 23) + Math.random() * 22)*size;
    p.style.setProperty("--dx", `${Math.cos(angle)*length}px`);
    p.style.setProperty("--dy", `${-Math.sin(angle)*length}px`);
    layer.append(p);
    p.addEventListener("animationend", () => p.remove(), {once:true});
    setTimeout(() => p.remove(), 800);
  }
}
function battleActive() {
  return phase === "reeling" && document.body.dataset.page === "game" && !$("clubDialog").open && !document.hidden;
}
function releaseControls() {
  const captured = pointer, surface = captureSurface;
  pointer = key = captureSurface = null;
  if (captured !== null && surface?.hasPointerCapture(captured)) surface.releasePointerCapture(captured);
  if (battle) {
    setPull(battle, false, true);
  }
}
function animate(t) {
  if (!battle) return;
  const dt = Math.max(0, Math.min((t-lastTick)/1000, .1));
  lastTick = t;
  if (battleActive()) {
    advanceBattle(battle, dt);
    renderBattle();
    if (battle.outcome) {
      settleBattle(battle.outcome);
      return;
    }
  } else if (battle.holding || pointer !== null || key) releaseControls();
  frame = requestAnimationFrame(animate);
}
function bite() {
  escapeReason = "";
  battle = castGear.ticket ? rankedBattle(castGear.ticket,castGear) : createBattle(hooked,castGear);
  setPhase("reeling");
  renderBattle = battleView(battle, splash);
  renderBattle();
  splash();
  sound("bite");
  if (!reducedMotion()) navigator.vibrate?.([45,35,65]);
  // The router returns to the dock synchronously when the bite locks input.
  lastTick = performance.now();
  frame = requestAnimationFrame(animate);
}
async function cast(retry = false) {
  if (!idle() || changingScene || (retry && phase !== "escaped")) return;
  const previous = phase;
  const lifecycle = ++castLifecycle;
  castGear = equipped(game.tackle);
  setPhase("paying");
  let attempt;
  try {
    const enoughBait = game.tackle.bait >= (retry ? RETRY_BAIT : castBaitCost(castGear.rod));
    const ticket = !inRift() && enoughBait && (!retry || retryProof)
      ? await requestTicket(locationId,retry ? retryProof : null) : null;
    if (lifecycle !== castLifecycle) return;
    attempt = await beginCast(locationId,retry ? hooked : null,ticket);
  } catch (error) {
    console.warn("Could not save cast", error);
    if (lifecycle !== castLifecycle) return;
    setPhase(previous);
    toast("บันทึกการเหวี่ยงเบ็ดไม่สำเร็จ ลองอีกครั้ง");
    return;
  }
  if (lifecycle !== castLifecycle) return;
  if (attempt.error) {
    setPhase(previous);
    if (attempt.error === "bait") {
      const needed = attempt.cost ?? (retry ? RETRY_BAIT : castBaitCost(equipped(game.tackle).rod));
      missingBait = needed;
      missingBaitRod = retry ? null : equipped(game.tackle).rod.id;
      $("phaseHint").innerHTML = `ต้องใช้เหยื่อ ${needed} ชิ้น · <a href="#shop/bait">เติมเหยื่อที่ร้านค้า</a>`;
      toast(`เหยื่อกินไม่พอ ต้องใช้ ${needed} ชิ้น`);
    } else if (attempt.error === "closed") {
      toast("รอบห้วงสมุทรสิ้นสุดแล้ว");
      location.hash = "tournament";
    } else if (attempt.error === "stale") {
      setPhase("ready");
      toast("รอบเย่อเดิมสิ้นสุดแล้ว กรุณาเหวี่ยงใหม่");
    } else {
      $("phaseHint").innerHTML = 'คันเบ็ดรับน้ำหนักปลารอบนี้ไม่ได้ · <a href="#shop">เปลี่ยนอุปกรณ์</a>';
    }
    return;
  }
  retryProof = null;
  hooked = attempt.fish;
  castAttempt = attempt;
  castGear = attempt;
  setPhase("casting"); sound("cast");
  stageTimer = setTimeout(() => {
    setPhase("waiting"); splash(); sound("splash");
    const wait = 550 + Math.random()*400;
    stageTimer = setTimeout(bite, wait * (castGear.lure.id === "swift" ? 1 - castGear.lure.bonus : 1));
  }, reducedMotion() ? 120 : 580);
}
async function settleBattle(outcome) {
  if (phase !== "reeling") return;
  // setPhase clears the battle before the save lock is acquired.
  const proof = battle.proof;
  const perfects = battle.perfects;
  hooked = { ...hooked, hp: fishHP(battle) };
  const lifecycle = castLifecycle;
  if (outcome !== "caught") {
    escapeReason = outcome === "broken" ? "สายเบ็ดขาด!" : hooked.hp ? "สายหย่อน · ปลาสะบัดหลุด" : "สายหย่อน · ปลาหลุด";
    retryProof = proof;
    setPhase("escaping");
    try {
      const escaped = await escapeCast(castAttempt.id, hooked.hp);
      if (lifecycle !== castLifecycle) return;
      if (escaped) { setPhase("escaped"); splash(true); sound("escape"); }
      else setPhase("ready");
    } catch (error) {
      if (lifecycle === castLifecycle) { setPhase("ready"); toast("บันทึกผลการเย่อไม่สำเร็จ"); } console.warn(error);
    }
    return;
  }
  setPhase("landing");
  let result;
  const foundBefore = discoveries(game.museum);
  try { result = await finishCast(castAttempt.id, progressCatch, hooked.hp, proof, perfects); }
  catch (error) {
    console.warn("Could not finish cast", error);
    if (lifecycle !== castLifecycle) return;
    setPhase("ready");
    toast("บันทึกปลาที่จับได้ไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บ");
    return;
  }
  if (lifecycle !== castLifecycle) return;
  if (!result) { setPhase("ready"); if (inRift()) toast("รอบนี้หมดเวลาหรือบันทึกผลไปแล้ว"); return; }
  landedRank = result.rank;
  if (proof) {
    const reply = await submitCatch();
    if (lifecycle !== castLifecycle) return;
    landedRank = reply?.credit;
    if (!landedRank) toast(reply?.error ? "เก็บปลาแล้ว · ยืนยันอันดับไม่ได้" : "เก็บปลาแล้ว · รอส่งผลจัดอันดับ");
  }
  landedAutoSale = result.autoSale;
  landedXP = result.xp;
  landedPerfectPercent = result.perfectPercent;
  const completed = result.completed;
  $("catchReveal").dataset.dead = String(!hooked.hp);
  const tier = rarityKeys.indexOf(hooked.rarity);
  const reveal = $("catchReveal");
  reveal.className = "catch-reveal " + hooked.rarity;
  reveal.innerHTML = catchSummary(result);
  if (tier >= 2 && !reducedMotion() && document.documentElement.dataset.motion !== "medium") {
    const sparkle = document.createElement("div");
    sparkle.className = "catch-stars";
    sparkle.setAttribute("aria-hidden","true");
    for (let i = 0; i < tier*2; i++) {
      const star = document.createElement("i");
      star.style.left = (i+.5)*50/tier+"%";
      star.style.animationDelay = (i%3)*110+"ms";
      sparkle.append(star);
    }
    reveal.prepend(sparkle);
  }
  setPhase("caught"); splash(true); sound("catch", tier);
  const found = discoveries(game.museum);
  const news = [];
  if (result.chest) news.push("พบกล่องสมบัติ · เปิดที่เกาะฉัน");
  if (result.album) news.push("สะสมครบ 6 สถานะ · +25,000 G · +3 กล่อง");
  if (result.titleUnlocked) news.push("ปลดล็อกฉายา" + titleOf(hooked.location));
  if (result.companion) news.push("พบคู่หู " + skies[result.companion].fish);
  if (landedRank?.damage) news.push("บอส −" + landedRank.damage + " HP");
  if (found > foundBefore) {
    const reward = expeditionRewards.some(r => r.goal === found);
    news.push(`ภารกิจหกสายน้ำ · ${found}/${expeditionFish.length} ชนิด${reward ? " · รับรางวัลในกระเป๋า" : ""}`);
    sound("reward");
  } else if (landedRank?.promoted) {
    news.push("เลื่อนแรงค์เป็น " + landedRank.promoted);
    sound("podium");
    if (!reducedMotion()) $("catchReveal").animate([{filter:"brightness(1.65)"},{filter:"brightness(1)"}],{duration:650});
  } else if (completed) {
    sound("reward");
    news.push(game.completedDockQuests === completed ? "ภารกิจสำเร็จ · ปลดล็อกรูปโปรไฟล์หมึกมงกุฎ"
      : `ทำภารกิจสำเร็จ ${num(completed)} รายการ รับรางวัลแล้ว`);
  }
  if (news.length) toast(news.join(" · "));
}
function act() {
  unlockAudio();
  if (idle() && inRift() && !riftOpen(game.rift)) location.hash = "tournament";
  else if (idle()) cast();
}
export function visitWater(id) {
  location.hash = "game";
  if (!idle() || changingScene) return toast("จบรอบนี้ก่อนเปลี่ยนจุดตกปลา");
  changeLocation(id);
}
async function changeLocation(id) {
  if (!idle() || changingScene) return;
  const chosen = waterById(id).id;
  if (chosen === locationId) return;
  const sequence = ++sceneSelection;
  changingScene = true;
  $("locationButton").disabled = true;
  renderBuff();
  button.disabled = true;
  try {
    await preloadScene(chosen);
    // A cast or a newer request won the race: preserve the active scene.
    if (sequence !== sceneSelection || !idle()) return;
    locationId = chosen;
    hooked = null;
    localStorage.setItem("lastLocation", locationId);
    setPhase("ready");
    renderWater();
    restoreRiftAttempt();
    sound("travel");
  } catch (error) {
    if (sequence === sceneSelection) toast("โหลดภาพสถานที่ไม่สำเร็จ กรุณาลองอีกครั้ง");
    console.warn("Location scene load failed", error);
  } finally {
    if (sequence === sceneSelection) {
      changingScene = false;
      $("locationButton").disabled = !idle();
      button.disabled = !idle() && phase !== "reeling";
      renderBuff();
    }
  }
}
function restoreRiftAttempt() {
  if (!idle() || !inRift() || !riftOpen(game.rift) || !game.rift.attempt) return;
  castAttempt = game.rift.attempt;
  hooked = castAttempt.fish;
  castGear = castAttempt;
  escapeReason = "";
  if (castAttempt.phase === "active") bite();
  else if (castAttempt.phase === "escaped") setPhase("escaped");
}
export async function enterRift() {
  if (inRift() && !idle()) {
    location.hash = "game";
    return;
  }
  if (!idle() || changingScene) { toast("จบรอบที่ท่าตกปลาก่อนเข้าห้วงสมุทร"); return; }
  changingScene = true;
  button.disabled = true;
  $("locationButton").disabled = true;
  try {
    await preloadScene(riftWater.id);
    const result = await openRift();
    if (!result.ok) {
      toast(result.error === "range" ? "คันเบ็ดนี้ยังรับปลาด่านนี้ได้ไม่ครบทุกระดับ" : "ต้องใช้ตั๋ว 3 ใบ");
      return;
    }
    locationId = riftWater.id;
    localStorage.setItem("lastLocation",locationId);
    location.hash = "game";
    hooked = null;
    setPhase("ready"); renderWater(); restoreRiftAttempt(); sound("travel");
  } catch (error) {
    console.warn("Rift entry failed",error);
    toast("เปิดรอบไม่สำเร็จ กรุณาลองอีกครั้ง");
  } finally {
    changingScene = false;
    $("locationButton").disabled = !idle();
    button.disabled = !idle() && phase !== "reeling";
    renderBuff();
  }
}
function castPrice(rod) {
  if (inRift()) return riftOpen(game.rift) ? `เหลือ ${game.rift.left}/${RIFT_ATTEMPTS} ครั้ง` : "รอบสิ้นสุดแล้ว";
  return `${castBaitCost(rod)} เหยื่อ`;
}
function refreshRiftStatus() {
  if (!inRift()) return;
  const closed = !riftOpen(game.rift);
  if (closed && ["casting","waiting","reeling"].includes(phase)) {
    castLifecycle++;
    clearTimeout(stageTimer);
    setPhase("ready");
    toast("รอบห้วงสมุทรสิ้นสุดแล้ว");
  } else if (idle() && button.dataset.riftClosed !== String(closed)) {
    setPhase(phase);
  }
  if (phase === "escaped") renderRetry();
}
function renderWater() {
  setHabitat(locationId);
  const water = waterById(locationId);
  $("waterName").textContent = water.name;
  $("waterType").textContent = water.habitat;
  $("sceneImage").src = sceneUrl(locationId);
  renderWeather(inRift());
  renderTeasers();
  renderBuff();
}
let teaserKey;
function renderTeasers() {
  const {found,total} = collectionAt(game.museum,locationId);
  const latest = game.recentCatches[0];
  const key = [locationId,game.pinnedFish,hasCaught(game.museum,game.pinnedFish),found,
    latest?.discoveryGold ? latest.name : ""].join("/");
  if (teaserKey === key) return;
  teaserKey = key;
  const fish = fishAt(locationId);
  const illustrated = fish.filter(f => fishPortrait({ ...f, location:locationId }));
  const featured = expeditionFish.find(f => f.location === locationId);
  const picks = ["common","rare","epic","legendary"].map(rarity =>
    featured?.rarity === rarity ? featured : illustrated.find(f => f.rarity === rarity)).filter(Boolean);
  const previews = [...new Set([...picks, ...illustrated])].slice(0,4).sort(compareGuideFish);
  const pin = speciesByName.get(game.pinnedFish);
  $("quickPin").hidden = !pin;
  $("quickPin").querySelector("span").textContent = pin?.name || "";
  $("quickPin").title = pin ? "ติดตาม " + pin.name : "";
  if (pin) {
    const existing = previews.findIndex(f=>f.name === pin.name);
    previews.splice(existing >= 0 ? existing : 3,1);
    previews.unshift(pin);
  }
  $("teasers").innerHTML = previews.length
    ? previews.map(f => card({location:locationId,...f},game,{eager:true,
      overlay:f === pin ? `<span class="pinned-label">★ ${esc(waterById(f.location).name)}</span>` : ""})).join("")
    : '<p class="empty-text">ยังไม่มีภาพปลาประจำแหล่งน้ำนี้</p>';
  $("waterCount").textContent = found + "/" + total + " ชนิด ›";
}
function setArt(element, source) {
  if (element.getAttribute("src") !== source) element.src = source;
}
let boostKey = "";
function renderBoosts() {
  const link = $("dockBoosts");
  const now = Date.now();
  const active = activeBoosts(game.bag, now);
  // An expired timer can still apply to the fish already on the line.
  const current = !idle() && phase !== "paying";
  const applied = current ? (Array.isArray(hooked?.boosts) ? hooked.boosts : []) : active;
  const visible = potions.filter(p => applied.includes(p.id));
  const key = visible.map(p => p.id).join("/");
  if (link.dataset.ids !== key) {
    link.hidden = !visible.length;
    link.dataset.ids = key;
    link.innerHTML = visible.map(p =>
      `<span data-potion="${p.id}"><img src="${gearImage("boost", p.id)}" alt=""><time></time></span>`
    ).join("");
  }
  if (visible.length) {
    const labels = visible.map((p,i) => {
      const left = active.includes(p.id) ? timeLeft(game.bag.expiresAt[p.id], now) : "";
      const clock = link.children[i].querySelector("time");
      if (clock.textContent !== (left || "✓")) clock.textContent = left || "✓";
      return p.name + (left ? " · เหลือ " + left : " · ใช้กับปลาตัวนี้");
    });
    link.title = labels.join(" / ");
    link.setAttribute("aria-label", "กระเป๋า · " + link.title);
  }
  if (boostKey !== active.join("/")) {
    boostKey = active.join("/");
    document.dispatchEvent(new Event("club-boost-change"));
  }
}
function renderOutfit() {
  renderBoosts();
  const { rod, lure, mod } = !idle() && castGear ? castGear : equipped(game.tackle);
  const price = button.querySelector(".cast-price");
  if (idle() && price) {
    const label = castPrice(rod);
    if (price.textContent !== label) price.textContent = label;
  }
  $("dockRod").textContent = rod.name + (rod.level ? " +"+rod.level : "");
  $("dockLure").textContent = lure.name;
  $("dockMod").hidden = mod.id === "standard";
  $("dockMod").title = mod.name + " · " + mod.effect;
  $("dockModName").textContent = mod.name;
  setArt($("dockModArt"), gearImage("mod", mod.id));
  const rodArt = $("dockRodArt");
  setArt(rodArt, rod.skin ? skinArt(rod.skin) : gearImage("rod", rod.id));
  $("rod").style.filter = rod.level ? `drop-shadow(0 0 ${1+rod.level*.3}px ${rod.level>=7 ? "#ffbd5b" : "#62efe5"})` : "";
  rodArt.style.filter = game.voyage.glow ? "sepia(1) saturate(6) hue-rotate(310deg)" : game.journal.tint ? "sepia(1) saturate(4) hue-rotate(142deg) brightness(1.25)" : rod.skin ? `hue-rotate(${skinHue(rod.skin.season)}deg)` : "";
  setArt($("dockLureArt"), gearImage("lure", lure.id));
  $("dockRod").parentElement.title = `คันเบ็ด${rod.name} · ${rarities[rod.rarity]}${rod.skin ? " · สกิน" + rarities[rod.skin.tier] : ""} · ดูโอกาสตกปลา`;
  $("dockLure").parentElement.title = "เหยื่อล่อ · " + lure.name;
  const stock = num(game.tackle.bait);
  $("dockBait").textContent = stock;
  $("dockBaitLink").title = `เหยื่อกิน ${stock} ชิ้น · ฟื้นถึง ${num(baitLimit(game.currentLevel))} ชิ้น`;
  $("dockBaitLink").setAttribute("aria-label", $("dockBaitLink").title);
  setArt($("floatAnchor").querySelector(".bobber"), lure.id === "wood" ? "./assets/ui/bobber.png" : gearImage("lure", lure.id));
  setRod(rod);
}
function renderRetry() {
  const rod = hooked && rodForCatch(equipped(game.tackle).rod,hooked);
  const fits = hooked && hooked.weight >= rod.min && hooked.weight <= rod.max;
  const button = $("retryButton");
  if (inRift()) {
    button.disabled = !fits || !riftOpen(game.rift) || game.rift.left < 1;
    button.title = button.textContent = "เย่อปลาตัวเดิม · ใช้ 1 โอกาส";
    return;
  }
  button.disabled = !fits || game.tackle.bait < RETRY_BAIT;
  button.title = !fits ? "เปลี่ยนคันเบ็ดให้รองรับน้ำหนักปลาตัวเดิม" : `ใช้เหยื่อกิน ${RETRY_BAIT} ชิ้น`;
  button.innerHTML = fits ? `${icon("arrow-repeat")} เย่อปลาตัวเดิม · ${RETRY_BAIT} เหยื่อ` : "เปลี่ยนคันเบ็ดเพื่อเย่อตัวเดิม";
}
function renderBook() {
  refreshIsland();
  renderTeasers();
  renderWeather(inRift());
  $("levelDisplay").textContent = `เลเวล ${num(game.currentLevel)}`;
  $("xpDisplay").textContent = `${num(game.currentXP)} / ${num(xpForLevel(game.currentLevel))} XP`;
  $("xpBar").max = xpForLevel(game.currentLevel); $("xpBar").value = game.currentXP;
  $("statCaught").textContent = num(game.totalCasts.value) + " ตัว";
  $("statWeight").textContent = num(game.totalWeight.value) + " กก.";
  $("statRecord").textContent = game.heaviestFish.value ? num(game.heaviestFish.value.weight) + " กก." : "—";
  $("statRecord").title = game.heaviestFish.value?.name || "";
  renderOutfit();
  if (missingBait && (game.tackle.bait >= missingBait || (missingBaitRod && missingBaitRod !== game.tackle.rod))) setPhase(phase);
  else if (phase === "escaped") renderRetry();
}
function showRecent() {
  const rows = game.recentCatches.length ? game.recentCatches.map((f,i) => `<button data-recent="${i}" class="catch-row">
    <span class="row-art">${fishArt(f)}</span><b>${isNewCatch(game,f) ? newRibbon : ""}${esc(f.name)}</b>${rarityLabel(f.rarity)}${statusBanner(f.status)}<span class="push">${num(f.weight)} กก.</span></button>`).join("") :
    `<div class="empty-recent">${icon("basket2")} <span>ปลาตัวแรกที่จับได้จะปรากฏที่นี่</span></div>`;
  panel("ปลาที่เพิ่งจับได้", `<div id="recentList">${rows}</div>`);
  $("recentList").onclick = e => {
    const btn = e.target.closest("[data-recent]");
    if (btn) showFish(game.recentCatches[Number(btn.dataset.recent)], showRecent);
  };
}
// Preserve button identity and its children through all countdown ticks.
let buffKey = "";
function renderBuff() {
  $("buffButton").hidden = inRift();
  const state = buffSchedule();
  const el = $("buffButton");
  const time = `${String(Math.floor(state.seconds / 60)).padStart(2, "0")}:${String(state.seconds % 60).padStart(2, "0")}`;
  const key = [state.round, state.active, state.level, state.water.id, locationId].join("/");
  if (key !== buffKey) {
    buffKey = key;
    const here = state.active && state.water.id === locationId;
    el.dataset.level = state.active ? String(state.level) : "0";
    el.dataset.here = String(here);
    $("buffTier").textContent = state.active ? "Lv." + state.level : "พัก";
    $("buffName").textContent = state.active ? state.water.name : "รอบถัดไป";
    el.title = state.active ? `บัพระดับ ${state.level} · ${state.water.name}${here ? " · กำลังได้รับบัพ" : ""}` : `รอบถัดไป · ${state.water.name}`;
    el.setAttribute("aria-label", el.title);
    document.dispatchEvent(new Event("club-buff-change"));
  }
  if ($("buffTime").textContent !== time) $("buffTime").textContent = time;
  const disabled = !idle() || changingScene;
  if (el.disabled !== disabled) el.disabled = disabled;
}

initUI();
await saveReady;
startRanking();
if (inRift() && !riftOpen(game.rift)) {
  locationId = "river";
  localStorage.setItem("lastLocation",locationId);
}
// Update legacy quests at startup and keep the progress on active goals.
if (localStorage.getItem("quests")) await changeSave(() => quests());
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
renderWater(); renderBook(); renderBuff(); setPhase("ready"); restoreRiftAttempt();
// A bite turns every part of the game document into a reel target, even
// the visible menus. Before the bite, native navigation remains unchanged.
let battlePress = false;
document.addEventListener("touchstart", event => {
  if (fishingLocked() && event.cancelable) event.preventDefault();
}, {passive:false,capture:true});
document.addEventListener("pointerdown", event => {
  if (!fishingLocked()) {
    if (event.isPrimary) battlePress = false;
    return;
  }
  if (event.cancelable) event.preventDefault();
  event.stopImmediatePropagation();
  if (event.button !== 0 || !event.isPrimary || pointer !== null) return;
  battlePress = true;
  if (!battleActive()) return;
  unlockAudio();
  pointer = event.pointerId;
  captureSurface = button.contains(event.target) ? button : scene;
  captureSurface.setPointerCapture(pointer);
  setPull(battle, true);
}, {capture:true});
function pointerEnd(event) {
  if (pointer !== event.pointerId) return;
  pointer = captureSurface = null;
  if (battle && !key) setPull(battle, false, event.type !== "pointerup");
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  document.addEventListener(type, pointerEnd, {capture:true});
// Block synthetic/keyboard clicks as well as ordinary clicks during the
// lock. A reel gesture ending after settlement cannot cast another fish.
document.addEventListener("click", event => {
  if (!fishingLocked() && !(battlePress && event.detail)) return;
  if (event.detail) battlePress = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, {capture:true});
button.onclick = () => act();
$("retryButton").onclick = () => cast(true);
$("helpButton").onclick = showHelp;
$("islandButton").onclick = () => showIsland();
$("quickPin").onclick = () => guideDetail(game.pinnedFish);
$("weatherButton").onclick = showWeather;
$("waterCount").onclick = showCollection;
$("locationButton").onclick = () => chooseLocation(locationId, changeLocation);
$("buffButton").onclick = () => chooseLocation(locationId, changeLocation, true);
$("dockOdds").onclick = () => showFitting(null, null, locationId, !idle() ? castAttempt : null);
$("guideButton").onclick = () => guide(locationId);
$("questButton").onclick = () => showQuests({current:locationId,guide:guideDetail,travel:visitWater});
$("recentButton").onclick = showRecent;
$("teasers").onclick = e => {
  const btn = e.target.closest("[data-species]");
  if (btn) guideDetail(btn.dataset.species);
};
document.addEventListener("keydown", e => {
  if (fishingLocked() && !e.altKey && !e.ctrlKey && !e.metaKey) {
    if (["Space","Enter","Tab","Escape"].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (["Space","Enter"].includes(e.code) && battleActive() && !e.repeat && !key) {
      key = e.code;
      setPull(battle, true);
    }
    return;
  }
  if (document.body.dataset.page !== "game" || e.altKey || e.ctrlKey || e.metaKey || $("clubDialog").open) return;
  if (e.code !== "Space" && !(e.code === "Enter" && e.target === button)) return;
  if (e.target.closest("a,input,select,textarea,[contenteditable],button") && e.target !== button) return;
  e.preventDefault();
  if (e.repeat || key) return;
  if (battleActive()) {
    key = e.code;
    setPull(battle, true);
  } else act();
}, true);
document.addEventListener("keyup", e => {
  if (e.code !== key) return;
  key = null;
  if (battle && pointer === null) setPull(battle, false);
});
window.addEventListener("blur", releaseControls);
document.addEventListener("club-route", releaseControls);
document.addEventListener("club-save", renderBook);
window.addEventListener("pagehide", () => {
  if (!idle()) { castLifecycle++; clearTimeout(stageTimer); setPhase("ready"); }
});
function refillIfDue() {
  const at = game.tackle.nextBaitAt;
  const now = Date.now();
  const interval = baitRefillInterval(game.currentLevel);
  if (game.tackle.bait < baitLimit(game.currentLevel) &&
      (at === null || at <= now || at > now + interval || game.tackle.baitIntervalMs !== interval)) {
    return changeSave(() => {});
  }
}
function tick() {
  refreshIsland();
  renderBuff();
  updateTimers();
  refreshGuide();
  renderWeather(inRift());
  refreshRiftStatus();
  refillIfDue();
  renderBoosts();
  document.dispatchEvent(new Event("club-clock"));
}
setInterval(tick, 1000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseControls();
  else tick();
});
window.addEventListener("pageshow", event => {
  tick();
  if (event.persisted) restoreRiftAttempt();
});
// Check independently of ranked play so new guests also get the gift.
let checkingGift = false;
async function checkGift() {
  if (!adminGiftPending() || checkingGift || document.hidden) return;
  checkingGift = true;
  try {
    const response = await fetch("./api/gift",{cache:"no-store",signal:AbortSignal.timeout(5000)});
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return;
    const previous = game.adminGift?.received;
    if (await claimAdminGift(await response.json())) {
      sound("reward");
      toast(previous ? "รับน้ำยาเพิ่มเติมแล้ว · ดูในกระเป๋า" :
        `รับของขวัญแล้ว · อุปกรณ์ สกิน รูปและกรอบโปรไฟล์ น้ำยาชนิดละ ${ADMIN_GIFT_POTIONS} ขวด`);
    }
  } catch (error) {
    // A static build or a failed request has no effect on an existing save.
    if (error.name === "QuotaExceededError") toast("พื้นที่ไม่พอบันทึกของขวัญ");
  } finally { checkingGift = false; }
}
const initialGift = await claimTimeBonus();
if (initialGift > 0) $("walletAmount").parentElement.title = `รวมโบนัสเวลา ${num(initialGift)} G`;
setInterval(async () => { const amount = await claimTimeBonus(); if (amount) toast(`ได้รับโบนัสเวลา ${num(amount)} G`); }, 60000);
checkGift();
window.addEventListener("online",checkGift);
document.addEventListener("visibilitychange",checkGift);
setInterval(checkGift,60000);
