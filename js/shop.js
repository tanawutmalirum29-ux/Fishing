import { coin, esc, icon, num } from "./art.js";
import { BAIT_INTERVAL, BAIT_PER_LEVEL, castBaitCost, baitLimit, canClaimBait, catalog, equipped, gearImage, rods } from "./equipment.js";
import { buyItem, claimEmergencyBait, equipItems, game } from "./save.js";
import { horizontalList } from "./horizontal-list.js";
import { closePanel, panel, toast } from "./ui.js";
import { sound } from "./audio.js";
import { activeBuff, displayOdds, fishingPool, locationList, rarities, simulationBuff, waterById } from "./locations.js";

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
  const type = isBait ? "เหยื่อกิน" : isRod ? (item.min ? "สายฟาร์ม" : "สายทั่วไป") : (item.effect ? "สายเฉพาะทาง" : "สายโชค");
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
      ${isRod ? `<small class="item-luck">${icon("stars")} โชค +${num(item.luck)}%${item.min ? ` · ${castBaitCost(item)} เหยื่อ` : ""}</small>` : ""}
    </div>
    <button class="shop-action" type="button" data-action="${action}" data-item="${item.id}" ${disabled ? "disabled" : ""}
      aria-label="${label} ${esc(name)}${owned ? "" : " " + num(item.price) + " G"}" title="${esc(title)}">${actionText}</button>
  </article>`;
}

let fittingCleanup;
export function showFitting(kind, id, location = localStorage.getItem("lastLocation"), cast = null) {
  fittingCleanup?.();
  const current = { rod: cast?.rod.id || game.tackle.rod, lure: cast?.lure.id || game.tackle.lure };
  let water = waterById(location).id, mode = "live", oddsKey = "";
  if (kind) current[kind] = id;
  const picker = (key, label) => `<div class="fit-picker"><div class="fit-art" data-fit-art="${key}"></div><label>${label}
    <select aria-label="ทดลอง${label}" data-fit="${key}">${catalog[key].map(item =>
      `<option value="${item.id}" ${item.id === current[key] ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></label></div>`;
  const body = panel("ลองจัดชุดอุปกรณ์", `<div class="fit-pair">${picker("rod", "คันเบ็ด")}${picker("lure", "เหยื่อล่อ")}</div>
    <div id="fitStats" aria-live="polite"></div>
     ${cast ? '<p class="fit-note">รอบที่เริ่มแล้วล็อกผลปลาไว้ · ตารางนี้ใช้สำหรับการตกครั้งถัดไป</p>' : ""}
    <div class="fit-odds-controls">
      <label>จุดตกปลา<select id="fitWater" aria-label="ทดลองจุดตกปลา">${locationList.map(w => '<option value="' + w.id + '"' + (w.id === water ? " selected" : "") + '>' + esc(w.name) + '</option>').join("")}</select></label>
      <label>บัพ<select id="fitBuff" aria-label="ทดลองระดับบัพ"><option value="live">บัพจริง</option><option value="1">จำลอง Lv.1</option><option value="2">จำลอง Lv.2</option><option value="3">จำลอง Lv.3</option></select></label>
    </div>
    <div id="fitOdds" aria-live="polite"></div>
    <button type="button" class="primary-btn wide-btn" id="wearSet"></button>`);
  const wear = body.querySelector("#wearSet");
  const odds = body.querySelector("#fitOdds");
  function updateOdds() {
    if (!wear.isConnected) { fittingCleanup?.(); return; }
    const { rod, lure } = equipped(current);
    const live = activeBuff();
    const buff = mode === "live" ? (live?.water.id === water ? live : null) : simulationBuff(water, Number(mode));
    const key = [water, rod.id, lure.id, mode, buff?.level || 0].join("/");
    if (key === oddsKey) return;
    oddsKey = key;
    const normal = fishingPool(water, rod, lure, null);
    const boosted = fishingPool(water, rod, lure, buff);
    if (!normal.total && !boosted.total) {
      odds.textContent = "ไม่มีปลาที่อยู่ในช่วงน้ำหนักนี้ · ไม่หักเหยื่อ";
      return;
    }
    const a = displayOdds(normal), b = displayOdds(boosted);
    const cell = row => row.possible ? row.percent + "%" : "0% · ตกไม่ได้";
    const label = mode === "live" ? (buff ? "บัพจริง Lv." + buff.level : "ไม่มีบัพในด่านนี้") : "จำลอง Lv." + buff.level;
    odds.innerHTML = '<table class="fit-odds-table"><caption>โอกาสตกปลาจริง · ' + esc(waterById(water).name)
      + '</caption><thead><tr><th scope="col">ระดับปลา</th><th scope="col">ไม่มีบัพ</th><th scope="col">' + label
      + '</th></tr></thead><tbody>' + a.map((row, i) => '<tr><th scope="row">' + esc(rarities[row.key])
        + '</th><td>' + cell(row) + '</td><td>' + cell(b[i]) + '</td></tr>').join("") + '</tbody></table>';
  }
  function update() {
    if (!wear.isConnected) return;
    const { rod, lure } = equipped(current);
    for (const key of ["rod", "lure"]) body.querySelector(`[data-fit-art="${key}"]`).innerHTML = productArt(key, current[key]);
    const stats = [
      ["น้ำหนักขั้นต่ำ", rod.min ? num(rod.min) + " กก." : "ตามธรรมชาติ"],
      ["น้ำหนักสูงสุด", num(rod.max) + " กก."],
      ["โชคเบ็ด / เหยื่อล่อ", "+" + num(rod.luck) + "% / +" + num(lure.luck) + "%"],
      ["น้ำหนักสุ่มโชครวม", "+" + num(rod.luck + lure.luck) + "%"],
      ["ใช้เหยื่อกิน", castBaitCost(rod) + " ชิ้น / ครั้ง"],
      ["สายเบ็ด", rod.min ? "ฟาร์ม · ลดปลาลึกลับ/จักรวาล" : "สะสม · ลุ้นสถิติ"]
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
    updateOdds();
  }
  for (const select of body.querySelectorAll("[data-fit]")) {
    select.onchange = () => { current[select.dataset.fit] = select.value; update(); };
  }
  body.querySelector("#fitWater").onchange = e => { water = e.target.value; updateOdds(); };
  body.querySelector("#fitBuff").onchange = e => { mode = e.target.value; updateOdds(); };
  wear.onclick = async () => {
    wear.disabled = true;
    if (await equipItems(current)) { closePanel(); toast("สวมชุดอุปกรณ์แล้ว"); }
    else update();
  };
  // The same shop may be open in a second tab.
  const cleanup = () => {
    document.removeEventListener("club-save", update);
    document.removeEventListener("club-buff-change", updateOdds);
    document.removeEventListener("club-panel-close", cleanup);
    if (fittingCleanup === cleanup) fittingCleanup = null;
  };
  fittingCleanup = cleanup;
  document.addEventListener("club-save", update);
  document.addEventListener("club-buff-change", updateOdds);
  document.addEventListener("club-panel-close", cleanup);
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
      : "ฟื้นครบแล้ว";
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
