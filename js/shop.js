import { coin, esc, icon, num } from "./art.js";
import { BAIT_INTERVAL, BAIT_PER_LEVEL, CAST_BAIT, baitLimit, canClaimBait, catalog, equipped, gearImage, rods } from "./equipment.js";
import { buyItem, claimEmergencyBait, equipItems, game } from "./save.js";
import { horizontalList } from "./horizontal-list.js";
import { closePanel, panel, toast } from "./ui.js";
import { sound } from "./audio.js";

const maxRodWeight = Math.max(...rods.map(rod => rod.max));
const weightRange = rod => rod.min ? `${num(rod.min)}–${num(rod.max)} กก.` : `สูงสุด ${num(rod.max)} กก.`;
function productArt(kind, id) {
  if (kind === "bait" && id === "supply") {
    return `<span class="supply-art"><img src="${gearImage("bait", "box")}" alt=""><img src="${gearImage("bait", "tin")}" alt=""></span>`;
  }
  return `<img class="gear-art" src="${gearImage(kind, id)}" alt="" decoding="async">`;
}
function itemCard(kind, item) {
  const isRod = kind === "rod", isBait = kind === "bait";
  const owned = !isBait && (isRod ? game.tackle.ownedRods : game.tackle.ownedLures).includes(item.id);
  const worn = !isBait && game.tackle[kind] === item.id;
  const affordable = game.money >= item.price;
  const action = worn ? "worn" : owned ? "equip" : "buy";
  const name = isRod && !item.min ? "เบ็ด" + item.name : item.name;
  const type = isBait ? "เหยื่อกิน" : isRod ? (item.min ? "การันตีขั้นต่ำ" : "สายทั่วไป") : (item.effect ? "สายเฉพาะทาง" : "สายโชค");
  const facts = isBait ? `${num(item.quantity)} ชิ้น · ${num(item.price / item.quantity)} G/ชิ้น`
    : isRod ? weightRange(item) : item.effect || `โชค +${num(item.luck)}%`;
  const actionText = worn ? icon("check-circle") + " สวมอยู่" : owned ? "สวมใส่" : `${affordable ? "ซื้อ " : ""}${coin} ${num(item.price)} G`;
  const label = worn ? "สวมอยู่" : owned ? "สวมใส่" : "ซื้อ";
  const disabled = worn || (!owned && !affordable);
  const title = !owned && !affordable ? `ขาดอีก ${num(item.price - game.money)} G` : `${label} ${name}`;
  const illustration = `<span class="item-type">${type}</span>${productArt(kind, item.id)}`;
  return `<article class="shop-card" data-product="${item.id}" data-category="${kind}" data-equipped="${worn}">
    ${isBait ? `<div class="item-display">${illustration}</div>`
      : `<button type="button" class="item-display" data-preview="${item.id}" aria-label="ทดลองจัดชุด ${esc(name)}">${illustration}<span class="item-preview-icon">${icon("sliders")}</span></button>`}
    <div class="item-info"><h2>${esc(name)}</h2><p>${esc(facts)}</p>
      ${isRod ? `<small class="item-luck">${icon("stars")} โชค +${num(item.luck)}%</small>` : ""}
    </div>
    <button class="shop-action" type="button" data-action="${action}" data-item="${item.id}" ${disabled ? "disabled" : ""}
      aria-label="${label} ${esc(name)}${owned ? "" : " " + num(item.price) + " G"}" title="${esc(title)}">${actionText}</button>
  </article>`;
}

function showFitting(kind, id) {
  const current = { rod: game.tackle.rod, lure: game.tackle.lure };
  if (kind) current[kind] = id;
  const picker = (key, label) => `<div class="fit-picker"><div class="fit-art" data-fit-art="${key}"></div><label>${label}
    <select aria-label="ทดลอง${label}" data-fit="${key}">${catalog[key].map(item =>
      `<option value="${item.id}" ${item.id === current[key] ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></label></div>`;
  const body = panel("ลองจัดชุดอุปกรณ์", `<div class="fit-pair">${picker("rod", "คันเบ็ด")}${picker("lure", "เหยื่อล่อ")}</div>
    <div id="fitStats" aria-live="polite"></div>
    <p class="fit-note">โบนัสโชคเพิ่มโอกาสสุ่มปลาหายากภายในช่วงน้ำหนักของคันเบ็ด</p>
    <button type="button" class="primary-btn wide-btn" id="wearSet"></button>`);
  const wear = body.querySelector("#wearSet");
  function update() {
    if (!wear.isConnected) return;
    const { rod, lure } = equipped(current);
    for (const key of ["rod", "lure"]) body.querySelector(`[data-fit-art="${key}"]`).innerHTML = productArt(key, current[key]);
    const stats = [
      ["น้ำหนักขั้นต่ำ", rod.min ? num(rod.min) + " กก." : "ตามธรรมชาติ"],
      ["น้ำหนักสูงสุด", num(rod.max) + " กก."],
      ["โบนัสโชครวม", "+" + num(rod.luck + lure.luck) + "%"],
      ["ใช้เหยื่อกิน", CAST_BAIT + " ชิ้น / ครั้ง"]
    ];
    body.querySelector("#fitStats").innerHTML = `<dl class="fit-stats">${stats.map(([key, value]) =>
      `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("")}</dl>
      <div class="fit-scale"><i style="left:${100*rod.min/maxRodWeight}%;width:${100*(rod.max-rod.min)/maxRodWeight}%"></i></div>
      <div class="fit-endpoints"><span>0 กก.</span><span>${num(maxRodWeight)} กก.</span></div>
      ${lure.effect ? `<p class="fit-effect">${icon("stars")} ${esc(lure.effect)}</p>` : ""}`;
    const owned = game.tackle.ownedRods.includes(rod.id) && game.tackle.ownedLures.includes(lure.id);
    const worn = game.tackle.rod === rod.id && game.tackle.lure === lure.id;
    wear.disabled = !owned || worn;
    wear.textContent = worn ? "กำลังสวมชุดนี้" : owned ? "สวมชุดนี้" : "ซื้ออุปกรณ์ให้ครบเพื่อสวมชุดนี้";
  }
  for (const select of body.querySelectorAll("[data-fit]")) {
    select.onchange = () => { current[select.dataset.fit] = select.value; update(); };
  }
  wear.onclick = async () => {
    wear.disabled = true;
    if (await equipItems(current)) { closePanel(); toast("สวมชุดอุปกรณ์แล้ว"); }
    else update();
  };
  // The same shop may be open in a second tab.
  document.addEventListener("club-save", update);
  document.addEventListener("club-panel-close", () => document.removeEventListener("club-save", update), { once: true });
  update();
}

export function initShop(screen) {
  const $ = selector => screen.querySelector(selector);
  const grid = $("#shopGrid");
  let kind = "rod", busy = false;
  const pages = horizontalList(grid, items => {
    const focused = document.activeElement;
    const itemId = grid.contains(focused) && (focused.dataset.item || focused.dataset.preview);
    grid.innerHTML = items.map(item => itemCard(kind, item)).join("");
    if (itemId) {
      const next = focused.dataset.preview ? grid.querySelector(`[data-preview="${itemId}"]`)
        : grid.querySelector(`[data-item="${itemId}"]:not(:disabled)`) || grid.querySelector(`[data-preview="${itemId}"]`);
      next?.focus({ preventScroll: true });
    }
  }, { singlePage: () => kind === "bait" });
  function clock() {
    if (!screen.isConnected) return;
    const { bait, nextBaitAt } = game.tackle;
    const limit = baitLimit(game.currentLevel);
    const seconds = Math.max(0, Math.ceil((nextBaitAt - Date.now()) / 1000));
    $("#baitClock").textContent = bait < limit
      ? `+1 ชิ้นใน ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2, "0")}`
      : bait > limit ? `สะสมเกินเพดาน ${num(bait - limit)} ชิ้น` : "ฟื้นครบแล้ว · ซื้อสะสมเพิ่มได้";
    $("#emergencyBait").hidden = !canClaimBait(game);
  }
  function render(reset = false) {
    if (!screen.isConnected) return;
    const { rod, lure } = equipped(game.tackle);
    $("#shopEquipped").textContent = kind === "bait"
      ? `ฟื้น 1 ชิ้นทุก ${BAIT_INTERVAL/60000} นาที · เพดานเพิ่ม ${BAIT_PER_LEVEL} ชิ้นต่อเลเวล`
      : `ชุดที่ใช้ · ${rod.name} / ${lure.name}`;
    $("#shopBait").textContent = num(game.tackle.bait);
    const limit = baitLimit(game.currentLevel);
    $("#shopLimit").textContent = `เพดานฟื้น ${num(limit)} · เลเวล ${num(game.currentLevel)}`;
    $("#baitMeter").max = limit;
    $("#baitMeter").value = Math.min(game.tackle.bait, limit);
    clock();
    for (const tab of screen.querySelectorAll("[data-kind]")) tab.setAttribute("aria-pressed", String(tab.dataset.kind === kind));
    pages.update(catalog[kind], reset);
  }
  function activate() {
    const requested = location.hash.split("/")[1];
    const next = Object.hasOwn(catalog, requested) ? requested : kind;
    const changed = next !== kind;
    kind = next;
    render(changed);
  }
  $(".shop-tabs").onclick = event => {
    const tab = event.target.closest("[data-kind]");
    if (!tab || tab.dataset.kind === kind) return;
    history.replaceState(history.state, "", "#shop/" + tab.dataset.kind);
    activate();
  };
  grid.onclick = async event => {
    const preview = event.target.closest("[data-preview]");
    if (preview) { showFitting(kind, preview.dataset.preview); return; }
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled || busy) return;
    busy = true;
    button.disabled = true;
    const item = catalog[kind].find(item => item.id === button.dataset.item);
    try {
      if (button.dataset.action === "equip") {
        if (await equipItems({ [kind]: item.id })) toast("สวมใส่" + item.name + "แล้ว");
      } else if (await buyItem(kind, item.id)) {
        sound("reward");
        toast(item.quantity ? `ได้รับเหยื่อกิน ${num(item.quantity)} ชิ้น` : `ซื้อ${item.name}แล้ว · สวมใส่ได้เลย`);
      } else toast("ซื้อไม่สำเร็จ โปรดตรวจเงินและอุปกรณ์ที่มี");
    } finally {
      busy = false;
      if (button.isConnected) render();
    }
  };
  $("#tryLoadout").onclick = () => showFitting();
  $("#emergencyBait").onclick = async () => {
    if (await claimEmergencyBait()) toast("ได้รับเหยื่อฉุกเฉิน 1 ชิ้น");
  };
  $(".bait-book").title = `ฟื้น 1 ชิ้นทุก ${BAIT_INTERVAL/60000} นาทีเมื่อมีเหยื่อต่ำกว่าเพดาน เพดานเพิ่ม ${BAIT_PER_LEVEL} ชิ้นต่อเลเวล ซื้อสะสมเกินได้`;
  document.addEventListener("club-save", () => render());
  setInterval(clock, 1000);
  return { activate };
}
