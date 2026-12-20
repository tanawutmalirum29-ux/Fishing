import { showSkins } from "./island-ui.js";
import { coin, esc, icon, num, rarityLabel } from "./art.js";
import { activeBoosts, boostBonus, POTION_MINUTES } from "./items.js";
import { gearSet, gearSets, gearSlots, baitRefillInterval, BAIT_PER_LEVEL, castBaitCost, rodStats, baitLimit, canClaimBait, catalog, equipped, gearImage, loadoutQuote, skinArt, skinHue } from "./equipment.js";
import { buyItem, claimEmergencyBait, equipItems, game, purchaseLoadout } from "./save.js";
import { horizontalList } from "./horizontal-list.js";
import { closePanel, panel, toast } from "./ui.js";
import { sound } from "./audio.js";
import { activeBuff, displayOdds, fishingPool, locationList, rarities, simulationBuff, waterById } from "./locations.js";
import { riftWater } from "./rift.js";

import { syncStyledSelect } from "./controls.js";
const weightRange = rod => rod.min ? `${num(rod.min)}–${num(rod.max)} กก.` : `สูงสุด ${num(rod.max)} กก.`;
function productArt(kind, id) {
  if (kind === "rod") {
    const { skin } = equipped({ ...game.tackle, rod:id }).rod;
    if (skin) return `<img class="gear-art" src="${skinArt(skin)}" style="filter:hue-rotate(${skinHue(skin.season)}deg)" alt="สกินที่ติดตั้งบนคันเบ็ด" decoding="async">`;
  }
  if (kind === "bait" && id === "supply") {
    return `<span class="supply-art"><img src="${gearImage("bait", "box")}" alt=""><img src="${gearImage("bait", "tin")}" alt=""></span>`;
  }
  return `<img class="gear-art" src="${gearImage(kind, id)}" alt="" decoding="async">`;
}
function itemCard(kind, item) {
  if (kind === "boost") return potionCard(item);
  const isRod = kind === "rod", isBait = kind === "bait";
  const owned = !isBait && game.tackle[gearSlots[kind]].includes(item.id);
  const worn = !isBait && game.tackle[kind] === item.id;
  const affordable = game.money >= item.price;
  const action = worn ? "worn" : owned ? "equip" : "buy";
  const name = isRod && !item.min ? "เบ็ด" + item.name : item.name;
  const type = kind === "mod" ? "ของแต่งเบ็ด" : isBait ? "เหยื่อกิน" : isRod ? (item.min ? "สายฟาร์ม" : "สายทั่วไป") : (item.effect ? "สายเฉพาะทาง" : "สายโชค");
  const facts = isBait ? `${num(item.quantity)} ชิ้น · ${num(item.price / item.quantity)} G/ชิ้น`
    : isRod ? weightRange(item) : item.effect || `โชค +${num(item.luck)}%`;
  const actionText = worn ? icon("check-circle") + " สวมอยู่" : owned ? "สวมใส่" : `${affordable ? "ซื้อ " : ""}${coin} ${num(item.price)} G`;
  const label = worn ? "สวมอยู่" : owned ? "สวมใส่" : "ซื้อ";
  const disabled = worn || (!owned && !affordable);
  const title = !owned && !affordable ? `ขาดอีก ${num(item.price - game.money)} G` : `${label} ${name}`;
  const pair = gearSets.find(set => set[kind] === item.id);
  const tag = pair ? (pair.featured ? "ใหม่ · " : "") + "ชุด" + catalog.rod.find(r => r.id === pair.rod).name : type;
  const illustration = `<span class="item-type">${item.upgradeOf ? icon("stars") + " รุ่นพิเศษ" : tag}</span>${productArt(kind, item.id)}${isRod ? rarityLabel(item.rarity) : ""}`;
  return `<article class="shop-card" data-product="${item.id}" data-category="${kind}" data-equipped="${worn}"${item.upgradeOf ? ` data-upgrade="${item.upgradeOf}"` : ""}>
    ${isBait ? `<div class="item-display">${illustration}</div>`
      : `<button type="button" class="item-display${isRod ? " " + item.rarity : ""}" data-preview="${item.id}" aria-label="ทดลองจัดชุด ${esc(name)}${isRod ? " ระดับ" + rarities[item.rarity] : ""}">${illustration}<span class="item-preview-icon">${icon("sliders")}</span></button>`}
    <div class="item-info"><h2>${esc(name)}</h2><p${kind === "lure" && facts.length > 24 ? ' class="long-effect"' : ""}>${esc(facts)}</p>
      ${isRod ? `<small class="item-luck">${icon("stars")} โชค +${num(item.luck)}%${item.min ? ` · ${castBaitCost(item)} เหยื่อ` : ""}</small>` : ""}
    </div>
    <button class="shop-action" type="button" data-action="${action}" data-item="${item.id}" ${disabled ? "disabled" : ""}
      aria-label="${label} ${esc(name)}${owned ? "" : " " + num(item.price) + " G"}" title="${esc(title)}">${actionText}</button>
  </article>`;
}

function potionCard(potion) {
  const { id, name, effect, price, detail } = potion;
  const affordable = game.money >= price;
  const title = affordable ? `ซื้อ${name} 1 ขวด` : `ขาดอีก ${num(price - game.money)} G`;
  return `<article class="shop-card" data-product="${id}" data-category="boost" data-potion="${id}">
    <div class="item-display potion-art">
      <span class="potion-stock">${icon("backpack2")} ${num(game.bag.items[id])}</span>
      ${productArt("boost", id)}
    </div>
    <div class="item-info">
      <h2>${name}</h2>
      <p>${effect}</p>
      <small>${detail}</small>
    </div>
    <button class="shop-action" type="button" data-action="buy" data-item="${id}" ${affordable ? "" : "disabled"}
      aria-label="ซื้อ${name} ${num(price)} G" title="${title}">${affordable ? "ซื้อ" : ""} ${coin} ${num(price)} G</button>
  </article>`;
}

let fittingCleanup;
export function showFitting(kind, id, location = localStorage.getItem("lastLocation"), cast = null, suggestion = null) {
  fittingCleanup?.();
  const current = Object.fromEntries(Object.keys(gearSlots).map(key => [key, cast?.[key]?.id || game.tackle[key]]));
  let water = waterById(location).id, mode = "live", oddsKey = "", pending = false, quotedCost = 0;
  if (kind) current[kind] = id;
  if (suggestion) current.lure = suggestion.lure;
  let lastSelected = kind || "rod";
  const picker = (key, label) => `<div class="fit-picker"><button type="button" class="fit-art" data-fit-art="${key}" tabindex="-1" aria-label="เลือกรูป${label}" aria-haspopup="dialog"></button><label>${label}
    <select aria-label="ทดลอง${label}" data-fit="${key}">${catalog[key].map(item =>
      `<option value="${item.id}" ${item.id === current[key] ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></label></div>`;
  const back = suggestion ? () => { cleanup(); suggestion.back(); } : null;
  const body = panel("ลองจัดชุดอุปกรณ์", `<div class="fit-layout">
    <section class="fit-gear"><div class="fit-pair">${picker("rod", "คันเบ็ด")}${picker("lure", "เหยื่อล่อ")}${picker("mod", "ของแต่ง")}</div>
      <div id="fitStats" aria-live="polite"></div>
      ${cast ? '<p class="fit-note">ชุดนี้ใช้กับการตกครั้งถัดไป</p>' : ""}
    </section>
    <section class="fit-results"><div class="fit-odds-controls">
      <label>จุดตกปลา<select id="fitWater" aria-label="ทดลองจุดตกปลา">${[...locationList,riftWater].map(w => '<option value="' + w.id + '"' + (w.id === water ? " selected" : "") + '>' + esc(w.name) + '</option>').join("")}</select></label>
      <label>บัพ<select id="fitBuff" aria-label="ทดลองระดับบัพ"><option value="live">บัพจริง</option><option value="1">จำลอง Lv.1</option><option value="2">จำลอง Lv.2</option><option value="3">จำลอง Lv.3</option></select></label>
    </div>
    <div id="fitOdds" aria-live="polite"></div></section>
    <div class="fit-action"><button type="button" class="primary-btn" id="wearSet"></button></div>
    </div>`, {wide:true,back});
  const wear = body.querySelector("#wearSet");
  const odds = body.querySelector("#fitOdds");
  function updateOdds() {
    if (!wear.isConnected) { fittingCleanup?.(); return; }
    const { rod, lure } = equipped({ ...game.tackle, ...current });
    const inRift = water === riftWater.id;
    const buffPicker = body.querySelector("#fitBuff");
    buffPicker.disabled = inRift;
    syncStyledSelect(buffPicker);
    const live = activeBuff();
    const buff = inRift ? null : mode === "live" ? (live?.water.id === water ? live : null) : simulationBuff(water, Number(mode));
    const boosts = activeBoosts(game.bag);
    const key = [water, rod.id, rod.luck, lure.id, mode, buff?.level || 0, ...boosts].join("/");
    if (key === oddsKey) return;
    oddsKey = key;
    const normal = fishingPool(water, rod, lure, null);
    const boosted = fishingPool(water, rod, lure, buff, boosts);
    if (!normal.total && !boosted.total) {
      odds.textContent = inRift ? "คันเบ็ดนี้ยังรับปลาด่านนี้ได้ไม่ครบทั้ง 5 ระดับ · ลองเปลี่ยนคันเบ็ด" : "ไม่มีปลาที่อยู่ในช่วงน้ำหนักนี้ · ไม่หักเหยื่อ";
      return;
    }
    const a = displayOdds(normal), b = displayOdds(boosted);
    const cell = row => row.possible && Number(row.percent) !== 0 ? row.percent + "%" : "0%";
    if (inRift) {
      odds.innerHTML = '<table class="fit-odds-table"><caption>โอกาสห้วงสมุทร · ไม่มีบัพ</caption><thead><tr><th scope="col">ระดับปลา</th><th scope="col">โอกาสจริง</th></tr></thead><tbody>'
        + a.map(row => '<tr><th scope="row">' + rarityLabel(row.key) + '</th><td>' + cell(row) + '</td></tr>').join("") + '</tbody></table>';
      return;
    }
    const label = boosts.includes("luck") ? "น้ำยา" + (buff ? " + บัพ Lv." + buff.level : "") :
      mode === "live" ? (buff ? "บัพจริง Lv." + buff.level : "บัพจริง (ไม่มี)") : "จำลอง Lv." + buff.level;
    odds.innerHTML = '<table class="fit-odds-table"><caption>โอกาสตกปลาจริง</caption><thead><tr><th scope="col">ระดับปลา</th><th scope="col">ไม่มีบัพ</th><th scope="col">' + label
      + '</th></tr></thead><tbody>' + a.map((row, i) => '<tr><th scope="row">' + rarityLabel(row.key)
        + '</th><td>' + cell(row) + '</td><td>' + cell(b[i]) + '</td></tr>').join("") + '</tbody></table>';
  }
  function update() {
    if (!wear.isConnected) return;
    const { rod, lure, mod } = equipped({ ...game.tackle, ...current });
    for (const key of Object.keys(gearSlots)) body.querySelector(`[data-fit-art="${key}"]`).innerHTML = productArt(key, current[key]);
    const { power, flex, strength, reel, protection } = rodStats(rod, mod);
    const luckBonus = boostBonus(activeBoosts(game.bag), "luck");
    const pair = gearSet(rod, lure);
    const hint = gearSets.find(s => s[lastSelected] === current[lastSelected])
      || gearSets.find(s => s.rod === rod.id || s.lure === lure.id);
    const pairName = hint && (hint.rod === rod.id
      ? catalog.lure.find(l => l.id === hint.lure).name
      : "เบ็ด" + catalog.rod.find(r => r.id === hint.rod).name);
    const stats = [
      ["น้ำหนักขั้นต่ำ", rod.min ? num(rod.min) + " กก." : "ตามธรรมชาติ"],
      ["น้ำหนักสูงสุด", num(rod.max) + " กก."],
      ["โชคเบ็ด / ล่อ", "+" + num(rod.luck) + "% / +" + num(lure.luck) + "%"],
      [luckBonus ? "โชครวมน้ำยา" : "โชครวม", "+" + num(rod.luck + lure.luck + luckBonus) + "%"],
      ["ใช้เหยื่อกิน", water === riftWater.id ? "ฟรี · ใช้ 1 โอกาสในรอบ" : castBaitCost(rod) + " ชิ้น / ครั้ง"],
      ["สายเบ็ด", rod.min ? "ฟาร์ม · ลดลึกลับ/จักรวาล" : "สะสม · ลุ้นสถิติ"]
    ];
    body.querySelector("#fitStats").innerHTML = `<dl class="fit-stats">${stats.map(([key, value]) =>
      `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("")}</dl>
      <p class="fit-note battle-stats">พลัง +${power}% · ยืดหยุ่น +${flex}% · ทน +${strength}% · รอก +${reel}% · ลดเสียเลือด ${num(protection * 100)}%${mod.green || mod.counter ? " · " + mod.effect : ""}</p>
      ${lure.effect ? `<p class="fit-effect">${icon("stars")} ${esc(lure.effect)}</p>` : ""}
      ${pair ? `<p class="fit-effect pair-effect">โบนัสชุด · ${pair.effect}</p>` : hint ?
        `<button type="button" class="fit-effect pair-effect" id="tryPair" ${pending ? "disabled" : ""}>ลองจับคู่${pairName} · ${hint.effect}</button>` : ""}`;
    const tryPair = body.querySelector("#tryPair");
    if (tryPair) tryPair.onclick = () => {
      for (const select of body.querySelectorAll("[data-fit]")) {
        const key = select.dataset.fit;
        if (!hint[key]) continue;
        current[key] = select.value = hint[key];
        syncStyledSelect(select);
      }
      update();
      wear.focus({preventScroll:true});
    };
    const quote = loadoutQuote(game.tackle, current);
    quotedCost = quote.cost;
    const worn = Object.keys(gearSlots).every(key => game.tackle[key] === current[key]);
    const affordable = game.money >= quote.cost;
    wear.disabled = pending || worn || !affordable;
    wear.dataset.cost = String(quote.cost);
    wear.dataset.action = worn ? "worn" : quote.missing.length ? "buy" : "equip";
    wear.textContent = pending ? "กำลังจัดชุด…" : worn ? "กำลังสวมชุดนี้" : quote.missing.length
      ? `ซื้อและสวม · ${num(quote.cost)} G` : "สวมชุดนี้";
    wear.title = !affordable ? `เงินไม่พอ · ขาดอีก ${num(quote.cost - game.money)} G` : "";
    wear.setAttribute("aria-label", wear.title ? wear.textContent + " · " + wear.title : wear.textContent);
    updateOdds();
  }
  for (const select of body.querySelectorAll("[data-fit]")) {
    select.closest(".fit-picker").querySelector(".fit-art").onclick = () => {
      select.nextElementSibling.click();
    };
    select.onchange = () => { lastSelected = select.dataset.fit; current[lastSelected] = select.value; update(); };
  }
  body.querySelector("#fitWater").onchange = e => { water = e.target.value; update(); };
  body.querySelector("#fitBuff").onchange = e => { mode = e.target.value; updateOdds(); };
  wear.onclick = async () => {
    if (pending || wear.disabled) return;
    const selection = {...current}, maxCost = quotedCost;
    pending = true;
    for (const select of body.querySelectorAll("[data-fit]")) {
      select.disabled = true;
      syncStyledSelect(select);
    }
    update();
    try {
      const result = await purchaseLoadout(selection, maxCost);
      if (result.ok) {
        if (wear.isConnected && wear.closest("dialog")?.open) (back || closePanel)();
        if (result.cost) sound("reward");
        toast(result.cost ? `ซื้อและสวมชุดแล้ว · ${num(result.cost)} G` : "สวมชุดอุปกรณ์แล้ว");
      } else toast("จัดชุดไม่สำเร็จ · ตรวจเงินและอุปกรณ์อีกครั้ง");
    } catch (error) {
      console.warn("Loadout purchase failed", error);
      toast("จัดชุดไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      pending = false;
      if (wear.isConnected && wear.closest("dialog")?.open) {
        for (const select of body.querySelectorAll("[data-fit]")) {
          select.disabled = false;
          syncStyledSelect(select);
        }
        update();
      }
    }
  };
  // The same shop may be open in a second tab.
  const cleanup = () => {
    document.removeEventListener("club-save", update);
    document.removeEventListener("club-boost-change", update);
    document.removeEventListener("club-buff-change", updateOdds);
    document.removeEventListener("club-panel-close", cleanup);
    if (fittingCleanup === cleanup) fittingCleanup = null;
  };
  fittingCleanup = cleanup;
  document.addEventListener("club-save", update);
  document.addEventListener("club-boost-change", update);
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
  }, { singlePage: () => kind === "bait" || kind === "boost" });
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
    const { rod, lure, mod } = equipped(game.tackle);
    const refillSeconds = baitRefillInterval(game.currentLevel) / 1000;
    const refillTime = `${Math.floor(refillSeconds / 60)}:${String(refillSeconds % 60).padStart(2, "0")}`;
    $(".bait-book").title = `ฟื้น 1 ชิ้นทุก ${refillTime} นาทีเมื่อมีเหยื่อต่ำกว่าเพดาน · ขั้นต่ำ 1:30 นาทีที่ Lv.30 · เพดานเพิ่ม ${BAIT_PER_LEVEL} ชิ้นต่อเลเวล ซื้อสะสมเกินได้`;
    screen.dataset.category = kind;
    $("#openBag").hidden = kind !== "boost";
    $("#tryLoadout").hidden = kind === "boost";
    $(".shop-scene h1").textContent = kind === "boost" ? "ร้านน้ำยาบูสต์" : kind === "mod" ? "ของแต่งเบ็ด" : "ร้านอุปกรณ์ตกปลา";
    $("#shopEquipped").textContent = kind === "boost" ? `กดใช้ในกระเป๋า · ขวดละ ${POTION_MINUTES} นาที` : kind === "bait"
      ? `ฟื้น +1 ทุก ${refillTime} นาที · ขั้นต่ำ 1:30 นาทีที่ Lv.30`
      : kind === "mod" ? "ซื้อครั้งเดียว · ใช้ได้ทุกคัน ครั้งละ 1 ชิ้น"
      : `ชุดที่ใช้ · ${rod.name} / ${lure.name}${mod.id === "standard" ? "" : " / " + mod.name}`;
    const limit = baitLimit(game.currentLevel);
    // The denominator is the regeneration limit, not a hard storage cap.
    $("#shopBait").textContent = `${num(game.tackle.bait)}/${num(limit)}`;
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
    const category = kind;
    const item = catalog[category].find(item => item.id === button.dataset.item);
    try {
      if (button.dataset.action === "equip") {
        if (await equipItems({ [kind]: item.id })) toast("สวมใส่" + item.name + "แล้ว");
      } else if (await buyItem(kind, item.id)) {
        sound("reward");
        toast(category === "boost" ? `เก็บ${item.name}แล้ว · กดใช้ในกระเป๋า`
          : item.quantity ? `ได้รับเหยื่อกิน ${num(item.quantity)} ชิ้น` : `ซื้อ${item.name}แล้ว · สวมใส่ได้เลย`);
      } else toast("ซื้อไม่สำเร็จ โปรดตรวจเงินและอุปกรณ์ที่มี");
    } catch (error) {
      console.warn("Shop transaction failed", error);
      toast("บันทึกการซื้อหรือเปลี่ยนชุดไม่สำเร็จ");
    } finally {
      busy = false;
      if (button.isConnected) render();
    }
  };
  $("#tankShop").onclick = () => showSkins();
  $("#tryLoadout").onclick = () => showFitting();
  $("#emergencyBait").onclick = async () => {
    if (await claimEmergencyBait()) toast("ได้รับเหยื่อฉุกเฉิน 1 ชิ้น");
  };
  document.addEventListener("club-save", () => render());
  setInterval(clock, 1000);
  return { activate };
}
