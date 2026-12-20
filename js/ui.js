import { CLOUD_LIMIT } from "./cloud-codec.js";
import { hasCaught, isNewCatch, titleOf } from "./journal.js";
import { firstCatchGold } from "./economy.js";
import "../auth.js";
import { fishProfile, styles } from "./battle.js";
import { deadPricePercent, fishHP } from "./fish-rules.js";
import "./viewport.js";
import { closeStyledSelect, installStyledControls, syncStyledSelect } from "./controls.js";
import { horizontalList } from "./horizontal-list.js";
import { portraits, portraitSrc, canWearPortrait, frames, canWearFrame, publicFrame, cleanPlayerName, nameLimit } from "./profiles.js";
import { museumDiscoveryCounts, game, xpForLevel, savePlayerProfile } from "./save.js";
import { rarityKeys, speciesByName, waterById } from "./locations.js";
import { coin, esc, fishArt, statusBanner, icon, newRibbon, num, rarityLabel } from "./art.js";
import { settings, setAudio, sound } from "./audio.js";

const $ = id => document.getElementById(id);
const narrowBar = matchMedia("(max-width: 960px)");
const compactMoney = new Intl.NumberFormat("th-TH", { notation: "compact", maximumFractionDigits: 1 });
let backAction, closeAction, toastTimer, panelPages;
const nav = [
  ["game","#game","water","ท่าตกปลา"],
  ["shop","#shop","shop","ร้านค้า"],
  ["bag","#bag","backpack2","กระเป๋า"],
  ["storage","#storage","basket2","คลังปลา"],
  ["museum","#museum","journal-bookmark","พิพิธภัณฑ์"],
  ["tournament","#tournament","trophy","แข่งขัน"]
];
export function setActivePage(page) {
  for (const link of document.querySelectorAll("#clubHeader nav a")) {
    if (link.getAttribute("href") === "#" + page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const titles = { game:"ท่าตกปลา", shop:"ร้านอุปกรณ์ตกปลา", bag:"กระเป๋านักตกปลา", storage:"คลังปลา", museum:"พิพิธภัณฑ์ปลา", tournament:"ทัวร์นาเมนต์" };
  document.title = (titles[page] || titles.game) + " · Cast Club";
}
function setMotion() {
  const stored = localStorage.getItem("graphicsMode");
  document.documentElement.dataset.motion = stored || "system";
}
export function reducedMotion() {
  return document.documentElement.dataset.motion === "low" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export function initUI() {
  if (document.getElementById("clubDialog")) return;
  setMotion();
  const page = document.body.dataset.page;
  $("clubHeader").innerHTML = `<div class="bar-inner">
    <a href="#game" class="brand" aria-label="Cast Club ท่าตกปลา"><span class="brand-icon"><img src="./assets/ui/bobber.png" alt=""></span><span>CAST CLUB</span></a>
    <nav aria-label="เมนูหลัก">${nav.map(([id, href, glyph, name]) => `<a href="${href}" aria-label="${id === "tournament" ? "ทัวร์นาเมนต์" : name}"${id === "tournament" ? ' id="tourButton"' : ""}${page === id ? ' aria-current="page"' : ""}>${icon(glyph)}<span>${name}</span></a>`).join("")}</nav>
    <div class="account-tools"><span class="wallet">${coin}<span id="walletAmount">0</span><small>G</small></span>
      <button id="audioButton" class="icon-btn round-tool"></button>
      <button id="profileButton" class="avatar" aria-label="โปรไฟล์และการตั้งค่า">${portraitBadge(game.anglerProfile)}</button>
    </div></div>`;
  document.body.insertAdjacentHTML("beforeend", `<dialog id="clubDialog" aria-labelledby="dialogTitle">
    <div class="dialog-frame"><div class="dialog-head"><button id="dialogBack" class="icon-btn" aria-label="ย้อนกลับ" hidden>${icon("arrow-left")}</button>
    <h2 id="dialogTitle"></h2><button class="icon-btn close-btn" id="dialogClose" aria-label="ปิด">${icon("x-lg")}</button></div><div id="dialogBody"></div></div></dialog>
    <p id="clubToast" class="toast" role="status" hidden></p>`);
  $("dialogClose").onclick = dismissPanel;
  $("dialogBack").onclick = () => backAction?.();
  $("clubDialog").addEventListener("click", e => { if (e.target === $("clubDialog")) dismissPanel(); });
  // Escape matches the visible X while viewing a fish opened from the guide.
  $("clubDialog").addEventListener("cancel", e => {
    if ($("entryChoice")) { e.preventDefault(); return; }
    if (closeAction) { e.preventDefault(); dismissPanel(); }
  });
  $("clubDialog").addEventListener("close", () => {
    if ($("clubDialog").open) return;
    panelPages?.dispose(); panelPages = null;
    backAction = null;
    closeAction = null;
    document.body.classList.remove("dialog-open");
    document.dispatchEvent(new Event("club-panel-close"));
  });
  $("audioButton").onclick = () => {
    setAudio("enabled", !settings().enabled);
    if (settings().enabled) sound("bite");
  };
  $("profileButton").onclick = profile;
  document.addEventListener("club-profile", () => { updateIdentity(); renderAccount(); });
  document.addEventListener("club-profile", updateCapacity);
  updateCapacity();
  document.addEventListener("club-save", updateIdentity);
  updateIdentity();
  document.addEventListener("club-save", updateWallet);
  narrowBar.addEventListener("change", updateWallet);
  document.addEventListener("club-audio", updateAudio);
  updateWallet();
  updateAudio();
  installStyledControls();
  // Pointer taps on Safari must not leave a persistent orange focus ring.
  // Keyboard users still get a visible green focus indicator.
  document.addEventListener("pointerdown", () => {
    document.documentElement.dataset.inputMethod = "pointer";
  }, { capture: true, passive: true });
  document.addEventListener("keydown", e => {
    if (e.key === "Tab" || e.key.startsWith("Arrow")) {
      document.documentElement.dataset.inputMethod = "keyboard";
    }
  }, true);
}
function updateWallet() {
  const amount = $("walletAmount");
  amount.textContent = narrowBar.matches && game.money >= 10000 ? compactMoney.format(game.money) : num(game.money);
  amount.title = num(game.money) + " G";
}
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
export function panel(title, html, { wide = false, back = null, closeReturnsToBack = false } = {}) {
  closeStyledSelect();
  const dialog = $("clubDialog");
  panelPages?.dispose(); panelPages = null;
  dialog.classList.remove("paged-dialog", "horizontal-dialog");
  backAction = back;
  closeAction = closeReturnsToBack ? back : null;
  $("dialogBack").hidden = !back || closeReturnsToBack;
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
export function horizontalPanel(title, toolbar, gridClass, template, options = {}) {
  const body = panel(title, `${toolbar ? `<div class="book-toolbar">${toolbar}</div>` : ""}
    <div class="paged-grid horizontal-grid ${gridClass}" id="bookGrid" role="region" aria-label="${esc(title)}" tabindex="0"></div>`, {wide:true});
  $("clubDialog").classList.add("paged-dialog", "horizontal-dialog");
  const list = horizontalList($("bookGrid"), rows => { $("bookGrid").innerHTML = template(rows); }, options);
  panelPages = list;
  return {body, list};
}
export function closePanel() { closeStyledSelect(); $("clubDialog").close(); }
function dismissPanel() {
  if ($("entryChoice")) return;
  const action = closeAction;
  if (action) {
    closeAction = null;
    action();
  } else {
    closePanel();
  }
}
export function showFish(fish, back = null, {closeReturnsToBack = false} = {}) {
  const species = speciesByName.get(fish?.name);
  if (!species) return;
  sound("inspect", Math.max(0, rarityKeys.indexOf(fish.rarity)));
  const water = waterById(fish.location || species.location);
  const entry = game.museum[fish.name];
  const missing = fish.weight == null && !hasCaught(game.museum,fish.name);
  const profile = fishProfile(species);
  const rows = [
    ["แหล่งน้ำ",water.name],
    ["การต่อสู้", `ระดับ ${profile.tier+1} · สาย${styles[profile.style]}`],
    ...(Array.isArray(fish.boosts) && fish.boosts.includes("money") ? [["บูสต์เงิน","ราคาขายเพิ่ม 25%"]] : []),
    ...(fish.weight != null ? [["น้ำหนัก", num(fish.weight) + " กก."], ["สถานะ",fish.status || "ธรรมดา"],
      ["สภาพปลา", fishHP(fish) ? `ปลาเป็น · ${fishHP(fish)}/100 HP` : `ปลาตาย · ราคาขาย ${deadPricePercent}%`]] : []),
    ...(fish.weight == null && fish.bestStatus ? [["สถานะสูงสุด",fish.bestStatus]] : []),
    ["น้ำหนักธรรมดา",`${num(species.minWeight)}–${num(species.maxWeight)} กก.`],
    missing ? ["รางวัลจับครั้งแรก","+" + num(firstCatchGold[species.rarity]) + " G"] : ["จับได้แล้ว",num(entry?.count) + " ตัว"],
    ...(entry ? [["สถิติหนักสุด",num(entry.heaviest) + " กก."]] : [])
  ];
  if (entry?.lastCaught && !Number.isNaN(Date.parse(entry.lastCaught))) {
    rows.push(["วันที่ทำสถิติ", new Date(entry.lastCaught).toLocaleDateString("th-TH", {day:"numeric",month:"long",year:"numeric"})]);
  }
  const art = fishArt(fish, true, missing ? game.museum : null);
  return panel(fish.name, `<section class="fish-facts">
    <div class="fish-portrait">${art ? `<div class="detail-art art-pad ${esc(fish.rarity)}">${art}${isNewCatch(game,fish) ? newRibbon : ""}</div>` : ""}
      ${rarityLabel(fish.rarity)}</div>
    <dl class="detail-list">${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${k.startsWith("สถานะ") ? statusBanner(v) : esc(v)}</dd></div>`).join("")}</dl>
  </section>`, {back, closeReturnsToBack});
}
const profileLabel = () => game.anglerProfile.name || window.gameAuth?.profile?.username || "นักตกปลารับเชิญ";

// The ornament is a background behind the portrait. No frame can paint
// over the face, even when scaled down to the navigation button.
export function portraitBadge({avatar,frame,aura}, imageId = "") {
  return `<span class="portrait-badge" data-aura="${!!aura}" data-frame-id="${publicFrame(frame)}">
    <img ${imageId ? `id="${imageId}"` : ""} src="${esc(portraitSrc(avatar))}" alt=""></span>`;
}

function updateIdentity() {
  const src = portraitSrc(game.anglerProfile.avatar);
  for (const image of document.querySelectorAll("#profileButton img, #profilePortrait")) {
    if (image.getAttribute("src") !== src) image.src = src;
    image.parentElement.dataset.aura = String(game.journal.aura);
    const frame = game.anglerProfile.frame || "";
    if (image.parentElement.dataset.frameId !== frame) image.parentElement.dataset.frameId = frame;
  }
  $("profileButton").title = [profileLabel(),titleOf(game.journal.title)].filter(Boolean).join(" · ");
  if ($("profileName")) $("profileName").textContent = profileLabel();
}

function editProfile() {
  let selected = game.anglerProfile.avatar;
  let frame = game.anglerProfile.frame || "";
  const frameChoices = [{id:"",name:"ไม่ใส่กรอบ"}, ...frames];
  function frameLabel(item) {
    if (!item.id) return item.name;
    return item.name + " · " + (canWearFrame(game,item.id)
      ? item.goal ? "ปลดล็อกแล้ว" : "ฟรี"
      : `ค้นพบปลาในพิพิธภัณฑ์ ${Object.keys(game.museum).length}/${item.goal} ชนิด`);
  }
  const body = panel("แก้ไขโปรไฟล์", `<form id="profileEditor">
    <div class="identity-fields">
      ${portraitBadge(game.anglerProfile,"profilePreview")}
      <label for="playerName">ชื่อในเกม · แสดงในอันดับ
        <input id="playerName" name="playerName" value="${esc(profileLabel())}" maxlength="128"
          autocomplete="off" spellcheck="false" aria-describedby="profileFeedback">
      </label>
    </div>
    <div class="portrait-collection">
      <div class="profile-tabs">
        <button type="button" aria-controls="portraitGrid" aria-pressed="true">รูปโปรไฟล์ <small>${portraits.filter(p => canWearPortrait(game,p)).length}/${portraits.length}</small></button>
        <button type="button" aria-controls="frameGrid" aria-pressed="false">กรอบโปรไฟล์ <small>${frames.filter(f => canWearFrame(game,f.id)).length}/${frames.length}</small></button>
      </div>
      <div id="portraitGrid" class="portrait-grid">${portraits.map(item => {
        const locked = !canWearPortrait(game,item);
        const label = item.name + " · " + (locked ? item.requirement : item.requirement ? "ปลดล็อกแล้ว" : "ฟรี");
        return `<button type="button" data-portrait="${item.id}" data-locked="${locked}"
          title="${label}" aria-label="${label}" aria-pressed="${selected === item.id}">
          <img src="${portraitSrc(item.id)}" alt="">${icon(locked ? "lock" : "check2")}</button>`;
      }).join("")}</div>
      <div id="frameGrid" class="portrait-grid" hidden>${frameChoices.map(item => {
        const locked = !canWearFrame(game,item.id);
        const label = frameLabel(item);
        return `<button type="button" data-frame="${item.id}" data-locked="${locked}"
          title="${label}" aria-label="${label}" aria-pressed="${frame === item.id}">
          ${portraitBadge({avatar:selected,frame:item.id})}
          ${item.id ? rarityLabel(item.id) : "<small>ไม่ใส่กรอบ</small>"}${icon(locked ? "lock" : "check2")}
        </button>`;
      }).join("")}</div>
    </div>
    <p id="profileFeedback" role="status"></p>
    <button id="saveProfile" class="primary-btn" type="submit">บันทึกโปรไฟล์</button>
  </form>`, {back:profile});
  const form = body.querySelector("#profileEditor");
  const status = $("profileFeedback");
  const input = $("playerName");
  const save = $("saveProfile");
  function describe(item) {
    const locked = !canWearPortrait(game,item);
    status.classList.toggle("notice",locked);
    status.textContent = item.name + " · " + (locked ? item.requirement : item.requirement ? "ปลดล็อกแล้ว" : "ฟรี");
  }
  describe(portraits.find(item => item.id === selected));
  function describeFrame(item) {
    status.classList.toggle("notice",!canWearFrame(game,item.id));
    status.textContent = frameLabel(item);
  }
  form.querySelector(".profile-tabs").onclick = event => {
    const tab = event.target.closest("button");
    if (!tab) return;
    for (const b of form.querySelectorAll(".profile-tabs button")) {
      b.setAttribute("aria-pressed",String(b === tab));
      $(b.getAttribute("aria-controls")).hidden = b !== tab;
    }
    if ($("frameGrid").hidden) describe(portraits.find(item => item.id === selected));
    else describeFrame(frameChoices.find(item => item.id === frame));
  };
  $("frameGrid").onclick = event => {
    const button = event.target.closest("[data-frame]");
    if (!button || save.disabled) return;
    const item = frameChoices.find(item => item.id === button.dataset.frame);
    describeFrame(item);
    if (!canWearFrame(game,item.id)) return;
    frame = item.id;
    $("profilePreview").parentElement.dataset.frameId = frame;
    for (const b of form.querySelectorAll("[data-frame]"))
      b.setAttribute("aria-pressed",String(b === button));
  };
  $("portraitGrid").onclick = event => {
    const button = event.target.closest("[data-portrait]");
    if (!button || save.disabled) return;
    const item = portraits.find(item => item.id === button.dataset.portrait);
    describe(item);
    if (!canWearPortrait(game,item)) return;
    selected = item.id;
    for (const image of form.querySelectorAll("#profilePreview, #frameGrid img"))
      image.src = portraitSrc(selected);
    for (const b of form.querySelectorAll("[data-portrait]"))
      b.setAttribute("aria-pressed",String(b === button));
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    if (!cleanPlayerName(input.value)) {
      status.classList.add("notice");
      status.textContent = `กรอกชื่อในเกม 1–${nameLimit} ตัวอักษร`;
      input.focus();
      return;
    }
    save.disabled = true;
    try {
      const ok = await savePlayerProfile(input.value,selected,frame);
      if (!form.isConnected) return;
      if (ok) {
        profile();
        document.dispatchEvent(new Event("club-identity"));
        toast("บันทึกโปรไฟล์แล้ว");
      } else status.textContent = "ยังใช้รูปหรือกรอบนี้ไม่ได้ กรุณาเลือกใหม่";
    } catch {
      status.textContent = "บันทึกโปรไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง";
    } finally {
      save.disabled = false;
    }
  };
}

export function showWelcome() {
  const account = window.gameAuth;
  if (!account.showWelcome || account.state === "synced") return;
  panel("เลือกวิธีเข้าเล่น", `<section id="entryChoice">
    <div class="entry-scene"><span><img src="./assets/ui/bobber.png" alt="">CAST CLUB</span></div>
    <h2>เลือกวิธีเข้าเล่น</h2>
    <section id="cloudSave" aria-label="เซฟบนคลาวด์"></section>
    <div id="guestOption">
      <button type="button" id="guestPlay">${icon("person-circle")} เข้าเล่นแบบผู้เล่นชั่วคราว</button>
      <p>บันทึกเกมในเครื่องนี้<br>เชื่อม Google ภายหลังได้ที่โปรไฟล์</p>
    </div>
  </section>`);
  $("guestPlay").onclick = () => {
    account.playAsGuest();
    closePanel();
  };
  renderAccount();
  $("googleLoginBtn")?.focus({preventScroll:true});
}

function updateCapacity() {
  const warning = window.gameAuth?.bytes >= CLOUD_LIMIT * .8;
  const button = $("profileButton");
  if (warning && !button.hasAttribute("data-full"))
    toast("พื้นที่เซฟคลาวด์ใกล้เต็ม · ตรวจสอบที่โปรไฟล์");
  button.toggleAttribute("data-full",warning);
}

function renderAccount() {
  const box = $("cloudSave");
  if (!box || !$("clubDialog").open) return;
  const account = window.gameAuth;
  const { state, profile, message } = account;
  const welcome = $("entryChoice");
  if (welcome && state === "synced") {
    account.showWelcome = false;
    closePanel();
    toast("เชื่อมต่อ Google และซิงก์เซฟแล้ว");
    return;
  }
  if (welcome) {
    $("guestOption").hidden = Boolean(profile);
    welcome.querySelector("h2").textContent = profile ? "เซฟของคุณ" : "เลือกวิธีเข้าเล่น";
  }
  const busy = state === "login" || state === "syncing";
  const conflict = state === "conflict";
  const hint = welcome && !profile && message === "บันทึกเกมในเครื่องนี้"
    ? "เข้าสู่ระบบเพื่อเซฟบนคลาวด์และเล่นต่อบนเครื่องอื่น" : message;
  box.dataset.state = state;
  box.innerHTML = `<div class="cloud-title">
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M7 18H6a5 5 0 0 1 0-10 7 7 0 0 1 13.4 2A4 4 0 0 1 18 18h-1M12 20V11m-4 4 4-4 4 4"/></svg>
      <strong>เซฟบนคลาวด์</strong>
      ${profile ? '<button id="logoutBtn" type="button">ออกจากระบบ</button>' : ""}
    </div>
    ${profile ? `<small class="google-user">${esc(profile.email || profile.username)}</small>` : ""}
    <p role="status" id="authStatus">${esc(hint)}</p>
    ${profile && account.bytes != null ? `<div class="cloud-meter">
      <progress max="${CLOUD_LIMIT}" value="${account.bytes}" aria-label="พื้นที่เซฟคลาวด์"></progress>
      <small>ขนาดเซฟ ${num(Math.ceil(account.bytes/1000))} / ${CLOUD_LIMIT/1000} KB</small>
      ${account.bytes >= CLOUD_LIMIT*.8 ? '<b>พื้นที่ใกล้เต็ม · ขายปลาในคลังเพื่อเพิ่มพื้นที่</b>' : ""}
    </div>` : ""}
    <div class="cloud-actions">${profile ? conflict
      ? `${account.canRestore ? '<button type="button" id="useCloud">ใช้เซฟคลาวด์</button>' : ""}
         <button type="button" id="useDevice">ใช้เซฟเครื่องนี้</button>`
      : `<button type="button" id="syncCloud" ${busy ? "disabled" : ""}>${icon("arrow-repeat")} ${state === "error" ? "ลองซิงก์อีกครั้ง" : "ซิงก์ตอนนี้"}</button>`
      : `<button id="googleLoginBtn" type="button" ${busy ? "disabled" : ""}>
          <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.87 2.69-6.63Z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.95-2.18l-2.91-2.25c-.81.54-1.85.86-3.04.86a5.4 5.4 0 0 1-5.05-3.73H.94v2.33A9 9 0 0 0 9 18Z"/>
            <path fill="#FBBC05" d="M3.95 10.7a5.4 5.4 0 0 1 0-3.4V4.97H.94a9 9 0 0 0 0 8.06Z"/>
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.34l2.58-2.58A8.64 8.64 0 0 0 9 0 9 9 0 0 0 .94 4.97L3.95 7.3A5.4 5.4 0 0 1 9 3.58Z"/>
          </svg>เข้าสู่ระบบด้วย Google</button>`}</div>`;
  if (!profile) {
    $("googleLoginBtn").onclick = account.signInWithGoogle;
    return;
  }
  $("logoutBtn").onclick = account.signOut;
  if (!conflict) {
    $("syncCloud").onclick = account.check;
    return;
  }
  if ($("useCloud")) $("useCloud").onclick = () => {
    if (confirm("นำเซฟคลาวด์มาแทนเซฟในเครื่องนี้และโหลดเกมใหม่หรือไม่?")) account.useCloud();
  };
  $("useDevice").onclick = () => {
    if (confirm("ใช้เซฟในเครื่องนี้แทนข้อมูลบนคลาวด์ของบัญชีนี้หรือไม่?")) account.useDevice();
  };
}

function profile() {
  const { enabled, ambience, music, volume } = settings();
  const body = panel("โปรไฟล์และการตั้งค่า", `<section class="player-summary">
    <button type="button" class="profile-heading" id="editProfile">
    ${portraitBadge(game.anglerProfile,"profilePortrait")}
    <span><strong id="profileName">${esc(profileLabel())}</strong><small class="angler-title">${esc(titleOf(game.journal.title))}</small><small class="mono">${esc(game.playerId)}</small></span>
    <b>แก้ไข ${icon("chevron-right")}</b></button>
    ${game.adminGift?.received ? `<div class="gift-receipt">
      <img src="./assets/ui/bag.webp" alt=""><span><b>รับของขวัญพิเศษแล้ว ${icon("check-circle")}</b>
      <small>ปลดล็อกอุปกรณ์ สกิน รูปและกรอบโปรไฟล์แล้ว</small></span></div>` : ""}
    <div class="level-line"><b>เลเวล ${num(game.currentLevel)}</b><small>${num(game.currentXP)} / ${num(xpForLevel(game.currentLevel))} XP</small></div>
    <progress value="${game.currentXP}" max="${xpForLevel(game.currentLevel)}" aria-label="ประสบการณ์"></progress>
    <dl class="detail-list">
      <div><dt>เงิน<span>ในเกม</span></dt><dd>${num(game.money)} G</dd></div>
      <div><dt>ชนิด<span>ที่ค้นพบ</span></dt><dd>${num(museumDiscoveryCounts().active)} / ${num(speciesByName.size)}</dd></div>
      <div><dt><span>จำนวนปลาที่</span>จับได้</dt><dd>${num(game.totalCasts.value)} ตัว</dd></div>
      <div><dt><span>น้ำหนัก</span>รวม</dt><dd>${num(game.totalWeight.value)} กก.</dd></div>
      <div><dt><span>ตัวที่</span>หนักสุด</dt><dd>${game.heaviestFish.value ? esc(game.heaviestFish.value.name) + " · " + num(game.heaviestFish.value.weight) + " กก." : "—"}</dd></div>
    </dl>
    </section>
    <section class="player-options">
    <section id="cloudSave" aria-label="เซฟบนคลาวด์"></section>
    <h3 class="subhead">เสียงและเอฟเฟกต์</h3>
    <div class="sound-switches">
    <label class="setting">เสียงเกม<input type="checkbox" id="settingSound" ${enabled ? "checked" : ""}></label>
    <label class="setting">เพลงประกอบ<input type="checkbox" id="settingMusic" ${music ? "checked" : ""}></label>
    <label class="setting">เสียงน้ำรอบตัว<input type="checkbox" id="settingWater" ${ambience ? "checked" : ""}></label>
    </div>
    <label class="setting">ความดัง<input type="range" id="settingVolume" min="0" max="100" value="${Math.round(volume*100)}"></label>
    <label class="setting">เอฟเฟกต์ภาพ<select id="settingMotion"><option value="system">ตามอุปกรณ์</option><option value="high">เต็มรูปแบบ</option><option value="medium">ปานกลาง</option><option value="low">ลดการเคลื่อนไหว</option></select></label>
    </section>`);
  updateIdentity();
  renderAccount();
  $("editProfile").onclick = editProfile;
  body.querySelector("#settingSound").onchange = e => {
    setAudio("enabled", e.target.checked);
    $("settingVolume").value = Math.round(settings().volume * 100);
    if (e.target.checked) sound("bite");
  };
  body.querySelector("#settingMusic").onchange = e => setAudio("music", e.target.checked);
  body.querySelector("#settingWater").onchange = e => setAudio("ambience", e.target.checked);
  body.querySelector("#settingVolume").oninput = e => setAudio("volume", Number(e.target.value) / 100);
  $("settingVolume").onchange = () => sound("inspect");
  $("settingMotion").value = document.documentElement.dataset.motion;
  syncStyledSelect($("settingMotion"));
  $("settingMotion").onchange = e => {
    if (e.target.value === "system") localStorage.removeItem("graphicsMode");
    else localStorage.setItem("graphicsMode", e.target.value);
    setMotion();
  };
}
