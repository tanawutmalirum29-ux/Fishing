import { card, esc, icon, num, rarityOptions } from "./art.js";
import { syncStyledSelect } from "./controls.js";
import { equipped } from "./equipment.js";
import { fishStatuses } from "./fish-rules.js";
import { activeBoosts } from "./items.js";
import { collectionAt, compareRods, oddsText, speciesChances, titleOf, waters } from "./journal.js";
import { activeBuff, compareGuideFish, fishAt, fishingPool, speciesByName, waterById } from "./locations.js";
import { rankNow } from "./online.js";
import { riftWater } from "./rift.js";
import { changeSave, game } from "./save.js";
import { showFitting } from "./shop.js";
import { horizontalPanel, panel, showFish, toast } from "./ui.js";

// The dialog is shared. Keep updates scoped to its current mounted content.
let liveGuide;
export function refreshGuide() {
  if (!liveGuide) return;
  if (!liveGuide.root.isConnected || !document.getElementById("clubDialog").open) liveGuide = null;
  else liveGuide.update();
}
function watchOdds(root,location,render) {
  let previous;
  function update() {
    const active = activeBuff(rankNow());
    const buff = active?.water.id === location ? active : null;
    const boosts = activeBoosts(game.bag);
    const key = [buff?.round,...boosts,game.tackle.rod,game.tackle.lure,
      JSON.stringify(game.tackle.skinByRod),game.pinnedFish,game.totalCasts.value].join("/");
    if (previous === key) return;
    previous = key;
    render(buff,boosts);
  }
  liveGuide = {root,update};
  update();
}

export function guide(id, rarity = "all", query = "", anchor = 0, missing = false) {
  const tools = `<label class="search-field">${icon("search")}<input type="search" id="guideSearch" aria-label="ค้นหาปลาในแหล่งน้ำ" placeholder="ค้นหา" value="${esc(query)}"></label>
    <select id="guideRarity" aria-label="กรองคู่มือปลาตามระดับ">${rarityOptions()}</select>
    <button id="guideMissing" class="soft-btn" type="button" aria-pressed="${missing}" aria-label="เฉพาะปลาที่ยังไม่เคยจับ">ยังขาด</button>`;
  const species = [...fishAt(id)].sort(compareGuideFish);
  let chances;
  function tile(f) {
    const caught = game.museum[f.name]?.count > 0;
    const odds = oddsText(chances.get(f.name));
    const mark = game.pinnedFish === f.name ? "★ " : caught ? "✓ " : "";
    const detail = `<span class="guide-odds" data-blocked="${odds === "0%"}">${mark}${esc(odds)}</span>`;
    return card({...f,location:id},"","",false,detail);
  }
  const {body,list} = horizontalPanel("คู่มือปลา · " + waterById(id).name,tools,"guide-grid",
    rows => rows.length ? rows.map(tile).join("") : '<p class="empty-text">ไม่พบปลาตามตัวกรอง</p>',{initialAnchor:anchor});
  const search = body.querySelector("#guideSearch");
  const tier = body.querySelector("#guideRarity");
  const unseen = body.querySelector("#guideMissing");
  const update = (reset = true) => list.update(species.filter(f =>
    (rarity === "all" || f.rarity === rarity) && f.name.includes(query.trim())
    && (!missing || !game.museum[f.name]?.count)),reset);
  tier.value = rarity;
  syncStyledSelect(tier);
  watchOdds(search,id,(buff,boosts) => {
    const {rod,lure} = equipped(game.tackle);
    chances = speciesChances(fishingPool(id,rod,lure,buff,boosts));
    update(false);
  });
  search.oninput = e => { query=e.target.value; update(); };
  tier.onchange = e => { rarity=e.target.value; update(); };
  unseen.onclick = () => {
    missing = !missing;
    unseen.setAttribute("aria-pressed",String(missing));
    update();
  };
  body.onclick = e => {
    const button = e.target.closest("[data-species]");
    if (!button) return;
    const index = list.anchor;
    guideDetail(button.dataset.species,() => guide(id,rarity,query,index,missing));
  };
}

export function guideDetail(name,back = null) {
  const fish = speciesByName.get(name);
  if (!fish) return;
  const body = showFish(fish,back,{closeReturnsToBack:true});
  const section = document.createElement("section");
  section.className = "guide-tip";
  const base = fishStatuses[0][1];
  section.innerHTML = `<div class="tip-head"><strong>โอกาสเจอต่อครั้ง</strong>
      <button type="button" id="pinFish" class="soft-btn"></button></div>
    <div>สถานะธรรมดา · ${num(fish.minWeight*base)}–${num(fish.maxWeight*base)} กก.</div>
    <div id="rodPreview"></div>
    <div class="tip-summary" aria-live="polite"></div>
    <button type="button" class="primary-btn" id="fitGuideRod"></button>`;
  body.querySelector(".detail-list").before(section);
  const pin = section.querySelector("#pinFish");
  const preview = section.querySelector("#rodPreview");
  const fit = section.querySelector("#fitGuideRod");
  let selected = game.tackle.rod, rows, conditions;
  function display() {
    const pinned = game.pinnedFish === name;
    pin.setAttribute("aria-pressed",String(pinned));
    pin.textContent = pinned ? "★ เลิกปักหมุด" : "☆ ปักหมุด";
    const current = rows.find(item => item.rod.id === game.tackle.rod);
    const possible = rows.filter(item => item.chance > 0);
    const recommended = possible.find(item => item.owned) || possible[0];
    const active = rows.find(item => item.rod.id === selected);
    const picks = [...new Set([current,recommended,...possible.filter(r=>r.chance>current.chance),...rows])]
      .filter(Boolean).slice(0,3);
    if (!picks.includes(active)) picks[picks.length-1] = active;
    preview.innerHTML = picks.map(({rod}) =>
      `<button type="button" data-rod="${rod.id}" aria-pressed="${rod.id === selected}">
      ${esc(rod.name)}<small>${num(rod.min)}–${num(rod.max)} กก.</small></button>`).join("");
    const advice = !recommended ? "ไม่มีโอกาสช่วงนี้ · รอให้บัพหมด" : !active.chance
      ? "แนะนำคัน" + recommended.rod.name : "พบได้ " + active.count + " จาก " + fishAt(fish.location).length + " ชนิด";
    section.querySelector(".tip-summary").innerHTML = `<div><b>${esc(oddsText(active.chance))}</b> · ${esc(advice)}</div>
      <small>${active === current ? "ใช้อยู่" : "ทดลอง"} · ${esc(conditions)}</small>`;
    fit.hidden = !recommended;
    const choice = active.chance ? active : recommended;
    if (choice) {
      fit.textContent = "ลองจัดชุด · " + choice.rod.name + (choice.owned ? "" : " · " + num(choice.rod.price) + " G");
      fit.onclick = () => showFitting("rod",choice.rod.id,fish.location);
    }
  }
  watchOdds(section,fish.location,(buff,boosts) => {
    rows = compareRods(fish,game.tackle,buff,boosts);
    conditions = [equipped(game.tackle).lure.name,fish.location === riftWater.id ? "ใช้ตั๋ว" :
      buff ? "บัพ Lv."+buff.level : "ไม่มีบัพ", boosts.length ? "น้ำยา "+boosts.length+" ชนิด" : ""].filter(Boolean).join(" · ");
    display();
  });
  preview.onclick = e => {
    const button = e.target.closest("[data-rod]");
    if (!button) return;
    selected = button.dataset.rod;
    display();
    preview.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  };
  pin.onclick = async () => {
    pin.disabled = true;
    try {
      await changeSave(s => { s.pinnedFish = s.pinnedFish === name ? "" : name; });
      display();
    } catch { toast("บันทึกหมุดไม่สำเร็จ"); }
    finally { pin.disabled = false; }
  };
}

export function showCollection() {
  const rows = waters.map(w => {
    const {found,total,complete} = collectionAt(game.museum,w.id);
    return `<article class="water-record">
      <button type="button" data-guide="${w.id}">
        <span>${esc(w.name)} ${icon("chevron-right")}</span><b>${found} / ${total}</b>
        <progress value="${found}" max="${total}" aria-label="${esc(w.name)}"></progress>
      </button>
      <button type="button" class="text-btn" data-title="${w.id}" ${complete ? "" : "disabled"}>
        ${complete ? game.journal.title === w.id ? "✓ ใช้อยู่" : "ใช้ฉายา" : "ฉายาเมื่อครบ"} · ${esc(titleOf(w.id))}
      </button></article>`;
  });
  const body = panel("สมุดสะสมรายแหล่งน้ำ",`<div id="waterRecords">${rows.join("")}</div>`);
  body.onclick = async event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.guide) return guide(button.dataset.guide,"all","",0,true);
    if (button.dataset.title) await wearTitle(button,button.dataset.title);
  };
}
export async function wearTitle(button,id) {
  button.disabled = true;
  try {
    await changeSave(s => {
      if (id === "boss" ? s.journal.best > 0 : collectionAt(s.museum,id).complete)
        s.journal.title = s.journal.title === id ? "" : id;
    });
    document.dispatchEvent(new Event("club-identity"));
    if (button.dataset.title && button.isConnected) {
      for (const b of document.querySelectorAll("#waterRecords [data-title]")) {
        if (!b.disabled || b === button) b.textContent = (game.journal.title === b.dataset.title ? "✓ ใช้อยู่" : "ใช้ฉายา") + " · " + titleOf(b.dataset.title);
      }
    }
  } catch { toast("บันทึกฉายาไม่สำเร็จ"); }
  finally { button.disabled = false; }
}
