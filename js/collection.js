import { showCollection } from "./guide.js";
import { deadPricePercent, fishHP } from "./fish-rules.js";
import { card, coin, esc, icon, num, rarityLabel, statusBanner, rarityOptions } from "./art.js";
import { lockFish, configureAutoSell, game, museumFish, museumDiscoveryCounts, priceOf, saveReady, sellFish } from "./save.js";
import { rarities, rarityKeys, speciesByName } from "./locations.js";
import { closePanel, initUI, panel, showFish, toast } from "./ui.js";
import { horizontalList } from "./horizontal-list.js";
import { syncStyledSelect } from "./controls.js";
import { sound } from "./audio.js";

export async function collection(museum, root = document) {
  initUI();
  await saveReady;
  // Collection controls live in this cached screen; confirmation buttons live in the shared dialog.
  const $ = id => root.querySelector("#" + id) || document.getElementById(id);
  const grid = $("collectionGrid");
  if (museum) $("collectionCount").onclick = showCollection;
  let rarity = "all", query = "", sort = "rarity", shown = [];
  const pager = horizontalList(grid, paint);
  $("rarityFilter").innerHTML = rarityOptions();
  function render(reset = false) {
    const all = museum ? museumFish() : game.inventory;
    const discovery = museum ? museumDiscoveryCounts() : null;
    $("collectionCount").textContent = museum ? `ค้นพบ ${num(discovery.active)} จาก ${num(speciesByName.size)} ชนิด` : `เก็บไว้ ${num(all.length)} ตัว`;
    const total = all.reduce((sum, f) => sum + (museum ? f.count : priceOf(f)), 0);
    $("collectionValue").innerHTML = museum ? `${num(total)} <small>ตัวที่เคยจับ</small>` : `${coin} ${num(total)} <small>G</small>`;
    shown = all.filter(f => (rarity === "all" || f.rarity === rarity) && f.name.includes(query.trim()));
    if (museum) {
      shown.sort((a,b) => {
        if (sort === "name") return a.name.localeCompare(b.name,"th");
        const rank = rarityKeys.indexOf(b.rarity)-rarityKeys.indexOf(a.rarity);
        return (sort === "rarity" ? rank : 0) || b.heaviest - a.heaviest;
      });
    } else {
      shown.sort((a,b) => priceOf(b)-priceOf(a));
      $("sellBatch").disabled = !shown.some(f=>!f.locked);
      $("sellBatch").textContent = rarity === "all" && !query.trim() ? "ขายทั้งหมด" : "ขายตามตัวกรอง";
      const autoButton = $("autoSellButton");
      if (autoButton) {
        const preference = game.autoSell;
        autoButton.dataset.enabled = String(preference.enabled);
        autoButton.innerHTML = preference.enabled
          ? `<span>ขายอัตโนมัติถึง</span> ${rarityLabel(preference.maxRarity)}`
          : "ขายอัตโนมัติ · ปิด";
        autoButton.setAttribute("aria-label", preference.enabled
          ? `ตั้งค่าขายปลาอัตโนมัติ สูงสุดระดับ${rarities[preference.maxRarity]}`
          : "ตั้งค่าขายปลาอัตโนมัติ ปิดอยู่");
      }
    }
    pager.update(shown, reset);
  }
  function paint(visible) {
    if (!visible.length) {
      const filtered = Boolean(query || rarity !== "all");
      grid.innerHTML = `<div class="collection-empty">
        <h2>${filtered ? "ไม่พบปลาที่ตรงกัน" : museum ? "ยังไม่มีปลาในพิพิธภัณฑ์" : "คลังปลายังว่างอยู่"}</h2>
        <p>${filtered ? "ลองเปลี่ยนชื่อปลาหรือตัวกรอง" : museum ? "เมื่อจับปลาได้ สถิติของปลาชนิดนั้นจะบันทึกไว้ที่นี่" : "เหวี่ยงเบ็ดที่ท่าตกปลา แล้วกลับมาดูปลาที่จับได้ที่นี่"}</p>
        ${filtered ? '<button id="clearFilters" class="soft-btn">ล้างตัวกรอง</button>' : `<a class="primary-btn" href="#game">ไปตกปลา ${icon("arrow-right")}</a>`}</div>`;
      if ($("clearFilters")) $("clearFilters").onclick = () => { rarity = "all"; query = ""; $("search").value = ""; $("rarityFilter").value = "all"; syncStyledSelect($("rarityFilter")); render(true); };
      return;
    }
    grid.innerHTML = visible.map(f => {
      if (museum) return card(f, game, {overlay:f.status ? statusBanner(f.status) : "",detail:`<div class="card-facts"><span>จับได้ <b>${num(f.count)} ตัว</b></span><span>หนักสุด <b>${num(f.heaviest)} กก.</b></span></div>`});
      return card(f, game, {
        overlay:statusBanner(f.status),
        detail:`<div class="card-facts"><span>น้ำหนัก <b>${num(f.weight)} กก.</b></span><span>สถานะ ${statusBanner(f.status)}</span></div>`,
        action:`<div class="sale-row"><button class="fish-lock" data-lock="${esc(f.id)}" aria-pressed="${!!f.locked}" aria-label="${f.locked ? "ปลดล็อก" : "ล็อก"} ${esc(f.name)}">${f.locked ? "🔒" : "🔓"}</button>
          <button data-sell="${esc(f.id)}" class="sell-btn" ${f.locked ? "disabled" : ""}>${f.locked ? "ล็อกแล้ว" : "ขาย"} ${coin} ${num(priceOf(f))} G${Array.isArray(f.boosts) && f.boosts.includes("money") ? '<img class="sale-boost" src="./assets/tackle/boost-money.webp" title="รวมบูสต์เงินแล้ว" alt="รวมบูสต์เงินแล้ว">' : ""}</button></div>`
      });
    }).join("");
  }
  function confirmSale(items) {
    // Capture the IDs in this offer. New catches in another tab are never included.
    const kept = items.filter(f=>f.locked).length;
    items = items.filter(f=>!f.locked);
    if (!items.length) return;
    const ids = items.map(f => f.id);
    const total = items.reduce((sum, f) => sum + priceOf(f), 0);
    const dead = items.filter(f => !fishHP(f)).length;
    const name = items.length === 1 ? items[0].name : `ปลา ${num(items.length)} ตัว`;
    panel("ยืนยันการขาย", `<p>ขาย${esc(name)}ในราคา <strong>${num(total)} G</strong> สถิติการจับจะยังอยู่ในพิพิธภัณฑ์</p>
      ${kept ? `<p>เว้นปลาที่ล็อกไว้ ${num(kept)} ตัว</p>` : ""}
      ${dead ? `<p>ปลาตาย ${num(dead)} ตัว คิดราคา ${deadPricePercent}% ของปลาเป็นแล้ว</p>` : ""}
      <div class="dialog-actions"><button id="cancelSale" class="soft-btn">ยกเลิก</button><button id="confirmSale" class="primary-btn">${coin} ยืนยันการขาย</button></div>`);
    $("cancelSale").onclick = closePanel;
    $("confirmSale").onclick = async e => {
      e.currentTarget.disabled = true;
      const btn = e.currentTarget;
      let sale;
      try { sale = await sellFish(ids); }
      catch { btn.disabled = false; toast("ขายไม่สำเร็จ ลองใหม่อีกครั้ง"); return; }
      if (!btn.isConnected) return;
      const {count,earnings} = sale;
      closePanel();
      if (count) sound("coin");
      toast(count ? `ขายปลา ${num(count)} ตัว ได้ ${num(earnings)} G` : "ปลาชุดนี้ถูกล็อกหรือขายไปแล้ว");
    };
  }
  function configureAutomaticSale() {
    // Copy the current preference: cancelling the dialog must never save.
    const selected = { ...game.autoSell };
    const body = panel("ขายปลาอัตโนมัติ", `
      <p class="auto-sell-hint">ขายปลาที่จับได้ใหม่โดยอัตโนมัติ ตั้งแต่ระดับธรรมดาจนถึงระดับที่เลือก (รวมระดับนั้นด้วย)</p>
      <label class="setting auto-sell-toggle">เปิดขายอัตโนมัติ
        <input type="checkbox" id="autoSellEnabled" ${selected.enabled ? "checked" : ""} aria-label="เปิดหรือปิดขายปลาอัตโนมัติ">
      </label>
      <h3 class="subhead">ขายถึงระดับความหายาก</h3>
      <div class="auto-sell-tiers" role="group" aria-label="เลือกระดับสูงสุดที่จะขายอัตโนมัติ">
        ${rarityKeys.map(key => `<button type="button" class="auto-sell-tier" data-auto-sell-tier="${key}"
          aria-pressed="${selected.maxRarity === key}">${rarityLabel(key)}</button>`).join("")}
      </div>
      <h3 class="subhead">เว้นและล็อกไว้เมื่อเปิดขายอัตโนมัติ</h3>
      ${Object.entries({special:"สถานะพิเศษทุกสี",first:"จับได้ครั้งแรก",record:"ทำลายสถิติน้ำหนัก"}).map(([key,label])=>
        `<label class="setting">${label}<input type="checkbox" data-protect="${key}" ${selected[key] ? "checked" : ""}></label>`).join("")}
      <p class="auto-sell-note">ปลาที่อยู่ในคลังเดิมจะไม่ถูกขายย้อนหลัง · สถิติการจับและพิพิธภัณฑ์ยังบันทึกตามปกติ</p>
      <div class="dialog-actions"><button id="autoSellCancel" class="soft-btn">ยกเลิก</button>
        <button id="autoSellSave" class="primary-btn">บันทึกการตั้งค่า</button></div>`);
    const updateOptions = () => {
      for (const btn of body.querySelectorAll("[data-auto-sell-tier]")) {
        btn.setAttribute("aria-pressed", String(btn.dataset.autoSellTier === selected.maxRarity));
      }
    };
    body.querySelector("#autoSellEnabled").onchange = e => { selected.enabled = e.currentTarget.checked; };
    body.querySelector(".auto-sell-tiers").onclick = e => {
      const btn = e.target.closest("[data-auto-sell-tier]");
      if (!btn) return;
      selected.maxRarity = btn.dataset.autoSellTier;
      updateOptions();
    };
    body.querySelector("#autoSellCancel").onclick = closePanel;
    body.querySelector("#autoSellSave").onclick = async e => {
      e.currentTarget.disabled = true;
      try {
        for (const box of body.querySelectorAll("[data-protect]")) selected[box.dataset.protect] = box.checked;
        await configureAutoSell(selected);
        closePanel();
        sound("page");
        toast(selected.enabled
          ? `ขายปลาใหม่อัตโนมัติถึงระดับ${rarities[selected.maxRarity]}`
          : "ปิดการขายปลาอัตโนมัติแล้ว");
      } catch (error) {
        e.currentTarget.disabled = false;
        toast("บันทึกไม่สำเร็จ กรุณาลองใหม่");
        console.error("auto-sell setting:", error);
      }
    };
  }
  $("search").oninput = e => { query = e.target.value; render(true); };
  $("rarityFilter").onchange = e => { rarity = e.target.value; sound("page"); render(true); };
  if (museum) $("sort").onchange = e => { sort = e.target.value; render(true); };
  else {
    $("sellBatch").onclick = () => { if (shown.length) confirmSale(shown); };
    $("autoSellButton").onclick = configureAutomaticSale;
  }
  grid.onclick = e => {
    const lock = e.target.closest("[data-lock]");
    if (lock) {
      lock.disabled = true;
      lockFish(lock.dataset.lock,lock.getAttribute("aria-pressed") !== "true")
        .catch(()=>{ lock.disabled=false; toast("ล็อกปลาไม่สำเร็จ"); });
      return;
    }
    const sell = e.target.closest("[data-sell]");
    if (sell) {
      const fish = shown.find(f => f.id === sell.dataset.sell);
      if (fish) confirmSale([fish]);
      return;
    }
    const specimen = e.target.closest("[data-species]");
    if (specimen) {
      const fish = shown.find(f => specimen.dataset.id ? f.id === specimen.dataset.id : f.name === specimen.dataset.species);
      if (fish) showFish(fish);
    }
  };
  document.addEventListener("club-save", () => render());
  render();
  return { activate: render };
}
