import { card, coin, esc, filterButtons, fishArt, icon, num } from "./art.js";
import { game, museumFish, priceOf, saveReady, sellFish } from "./save.js";
import { rarityKeys, speciesByName } from "./locationตกปลา.js";
import { closePanel, initUI, panel, showFish, toast } from "./ui.js";
import { sound } from "./audio.js";

export async function collection(museum) {
  initUI();
  await saveReady;
  const $ = id => document.getElementById(id);
  const grid = $("collectionGrid");
  let rarity = "all", query = "", sort = "rarity", shown = [];
  function render() {
    const all = museum ? museumFish() : game.inventory;
    $("filters").innerHTML = filterButtons(rarity);
    $("collectionCount").textContent = museum ? `ค้นพบ ${num(all.length)} จาก ${num(speciesByName.size)} ชนิด` : `เก็บไว้ ${num(all.length)} ตัว`;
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
      $("sellBatch").disabled = shown.length === 0;
      $("sellBatch").textContent = rarity === "all" && !query.trim() ? "ขายทั้งหมด" : "ขายปลาที่แสดง";
    }
    if (!shown.length) {
      const filtered = Boolean(query || rarity !== "all");
      grid.innerHTML = `<div class="collection-empty"><div class="empty-art">${fishArt({name:"ปลากระดี่",rarity:"common"}, true)}</div>
        <h2>${filtered ? "ไม่พบปลาที่ตรงกัน" : museum ? "ยังไม่มีปลาในพิพิธภัณฑ์" : "คลังปลายังว่างอยู่"}</h2>
        <p>${filtered ? "ลองเปลี่ยนชื่อปลาหรือตัวกรอง" : museum ? "เมื่อจับปลาได้ สถิติของปลาชนิดนั้นจะบันทึกไว้ที่นี่" : "เหวี่ยงเบ็ดที่ท่าตกปลา แล้วกลับมาดูปลาที่จับได้ที่นี่"}</p>
        ${filtered ? '<button id="clearFilters" class="soft-btn">ล้างตัวกรอง</button>' : `<a class="primary-btn" href="./index.html">ไปตกปลา ${icon("arrow-right")}</a>`}</div>`;
      if ($("clearFilters")) $("clearFilters").onclick = () => { rarity = "all"; query = ""; $("search").value = ""; render(); };
      return;
    }
    grid.innerHTML = shown.map(f => {
      if (museum) return card(f, `<div class="card-facts"><span>จับได้ <b>${num(f.count)} ตัว</b></span><span>หนักสุด <b>${num(f.heaviest)} กก.</b></span></div>`);
      return card(f, `<div class="card-facts"><span>น้ำหนัก <b>${num(f.weight)} กก.</b></span><span>สถานะ <b>${esc(f.status || "ธรรมดา")}</b></span></div>`,
        `<button data-sell="${esc(f.id)}" class="sell-btn">ขาย ${coin} ${num(priceOf(f))} G</button>`);
    }).join("");
  }
  function confirmSale(items) {
    // Capture the IDs in this offer. New catches in another tab are never included.
    const ids = items.map(f => f.id);
    const total = items.reduce((sum, f) => sum + priceOf(f), 0);
    const name = items.length === 1 ? items[0].name : `ปลา ${num(items.length)} ตัว`;
    panel("ยืนยันการขาย", `<p>ขาย${esc(name)}ในราคา <strong>${num(total)} G</strong> สถิติการจับจะยังอยู่ในพิพิธภัณฑ์</p>
      <div class="dialog-actions"><button id="cancelSale" class="soft-btn">ยกเลิก</button><button id="confirmSale" class="primary-btn">${coin} ยืนยันการขาย</button></div>`);
    $("cancelSale").onclick = closePanel;
    $("confirmSale").onclick = async e => {
      e.currentTarget.disabled = true;
      const { count, earnings } = await sellFish(ids);
      closePanel();
      if (count) sound("coin");
      toast(count ? `ขายปลา ${num(count)} ตัว ได้ ${num(earnings)} G` : "ปลาชุดนี้ขายไปแล้ว");
    };
  }
  $("search").oninput = e => { query = e.target.value; render(); };
  $("filters").onclick = e => {
    const button = e.target.closest("[data-filter]");
    if (button) { rarity = button.dataset.filter; render(); }
  };
  if (museum) $("sort").onchange = e => { sort = e.target.value; render(); };
  else $("sellBatch").onclick = () => { if (shown.length) confirmSale(shown); };
  grid.onclick = e => {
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
  document.addEventListener("club-save", render);
  render();
}
