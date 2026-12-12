import { POTION_MINUTES } from "./items.js";
import { deadPricePercent } from "./fish-rules.js";
import { sound } from "./audio.js";
import { card, esc, rarityOptions, icon, num } from "./art.js";
import { buffSchedule, compareGuideFish, fishAt, locationList, sceneUrl, waterById } from "./locations.js";
import { quests, reroll, rerollRemaining } from "./progression.js";
import { closePanel, horizontalPanel, pagedPanel, panel, showFish, toast } from "./ui.js";
import { syncStyledSelect } from "./controls.js";

const $ = id => document.getElementById(id);
export function showHelp() {
  panel("วิธีตกปลา", `<ol class="how-to">
    <li><b>เลือกจุดตกปลา</b><p>แตะ “เปลี่ยนจุด” เพื่อเลือกแหล่งน้ำ แต่ละแห่งมีปลาให้ค้นพบต่างกัน</p></li>
    <li><b>เหวี่ยงเบ็ดแล้วรอทุ่นจม</b><p>กดปุ่มเหวี่ยงเบ็ดหรือ Space ใช้เหยื่อกินตามคันเบ็ด (ทั่วไป 1 ชิ้น สายฟาร์ม 2–5 ชิ้น) ปลาหลุดแล้วลองตัวเดิมได้ด้วยเหยื่อ 5 ชิ้น</p></li>
    <li><b>คุมแรงตึงให้จับได้ 100%</b><p>กดปุ่มหรือ Space ค้างเพื่อดึง ปล่อยเพื่อผ่อนสาย ปลาจะว่ายหนีได้บ้าง ดึงแถวปลายขวาของแถบเขียวจะเร็วที่สุด อย่าค้างในสีแดง ขวาสุดสายขาด ซ้ายสุดสายหย่อนจนปลาหลุด</p></li>
    <li><b>ดูเลือดปลาที่ทุ่น</b><p>แถบเขียวจะหดตอนปลาสู้และขยายคืนตอนพัก ทุกครั้งที่ดึงปลาจะเสียเลือด ยิ่งดึงเลยสีเขียว ฝืนตอนปลาพุ่ง หรือใช้คันเบ็ดใกล้พิกัดน้ำหนัก ยิ่งเสียเลือดเร็ว เย่อตัวเดิมเลือดจะไม่ฟื้น ถ้าเหลือ 0 HP ปลาจะตาย แถบแรงตึงจะหยุด กดค้างดึงขึ้นฝั่งได้เลย ปล่อยแล้วดึงต่อได้โดยปลาไม่หลุด ขายได้ ${deadPricePercent}% ของราคาปกติ</p></li>
    <li><b>อ่านอาการปลา</b><p>สายพุ่งกระชากต้องรีบผ่อน สายพละกำลังให้รอช่วงอ่อนแรง สายเจ้าเล่ห์จะแกล้งนิ่งก่อนพุ่ง ส่วนบอสจะสลับท่าและดิ้นแรงขึ้นเมื่อใกล้ฝั่ง ดูสายของปลาแต่ละชนิดได้ในคู่มือปลา</p></li>
    <li><b>Perfect Counter</b><p>เมื่อคันเบ็ดสั่นและขึ้นคำว่า “ปล่อย!” ให้ปล่อยปุ่ม รอจนปลาหยุดพุ่งแล้วกดดึงทันทีเพื่อรับโบนัสความคืบหน้า</p></li>
    <li><b>เลือกคันเบ็ดให้เหมาะกับปลา</b><p>พลังช่วยดึงเร็วขึ้น ความยืดหยุ่นช่วยซับแรงกระชากและลดการเสียเลือด ความทนช่วยยืดเวลาก่อนสายขาด และรอกช่วยคุมแรงดึงกับผ่อนสาย ดูค่าที่หน้า “ลองจัดชุด” ซื้อของแต่งได้ที่ร้าน ใช้ได้ทุกคันทีละ 1 ชิ้น เลือกสายถนอมปลาเพื่อลดการเสียเลือด ไกด์นำสายเพื่อขยายแถบเขียว หรือรอกกำลังเพื่อดึงเร็วขึ้น</p></li>
    <li><b>เก็บปลาหรือขาย</b><p>ปลาที่จับได้จะเข้าคลังและบันทึกในพิพิธภัณฑ์ นำเงินจากการขายปลาไปซื้อคันเบ็ด เหยื่อล่อ หรือเหยื่อกินในร้านค้า</p></li>
    <li><b>น้ำยาบูสต์และกระเป๋า</b><p>ซื้อจากร้านค้าแล้วเปิดกระเป๋ากดใช้ ขวดละ ${POTION_MINUTES} นาทีตามเวลาจริง ใช้ชนิดเดิมเพื่อต่อเวลา หรือใช้ต่างชนิดพร้อมกันได้ เก็บปลาจากภารกิจหกสายน้ำเพื่อรับน้ำยาและเงินเพิ่ม</p></li>
    <li><b>จัดอุปกรณ์และเติมเหยื่อ</b><p>คันเบ็ดกำหนดช่วงน้ำหนัก สายฟาร์มการันตีขั้นต่ำแต่ลดโอกาสปลาระดับสูง เหยื่อล่อให้โบนัส ทั้งสองชิ้นใช้ซ้ำได้ เหยื่อกินฟื้น 1 ชิ้นทุก 5 นาทีในเลเวล 1 ลดลงตามเลเวล (เร็วสุด 1 นาที 30 วินาทีตั้งแต่เลเวล 30) เมื่อมีต่ำกว่าเพดานตามเลเวล เหยื่อที่ซื้อเก็บเกินเพดานได้</p></li>
  </ol><button class="primary-btn wide-btn" id="gotIt">พร้อมแล้ว</button>`);
  $("gotIt").onclick = closePanel;
}
export function chooseLocation(current, choose, focusBuff = false) {
  const state = buffSchedule();
  const {body, list} = horizontalPanel("เลือกจุดตกปลา", '<div id="buffMapSummary" class="buff-map-summary"><b data-buff-map-label></b><small data-buff-map-time></small><button class="soft-btn" type="button" data-buff-jump>ไปยังด่าน</button></div>', "water-grid", rows => rows.map(w =>
    `<button class="water-choice${w.id === current ? " chosen" : ""}" data-water="${w.id}" aria-label="${esc(w.name)}" aria-pressed="${w.id === current}">
      <span class="water-thumb"><img loading="lazy" src="${sceneUrl(w.id)}" alt=""></span>
      <span class="water-name">${esc(w.name)}</span>
      <span class="water-buff" hidden><b></b><small></small></span>
      ${w.id === current ? icon("check-circle") : ""}</button>`).join(""), {initialIndex: locationList.findIndex(w => w.id === (focusBuff ? state.water.id : current))});
  list.update(locationList);
  renderLocationBuffs();
  body.onclick = e => {
    const btn = e.target.closest("[data-water]");
    if (btn) { choose(btn.dataset.water); closePanel(); }
    else if (e.target.closest("[data-buff-jump]")) { choose(buffSchedule().water.id); closePanel(); }
  };
}
function writeText(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}
function renderLocationBuffs() {
  const summary = $("buffMapSummary");
  if (!summary) return;
  const state = buffSchedule();
  const time = countdown(state.seconds * 1000);
  writeText(summary.querySelector("[data-buff-map-label]"), state.active
    ? `บัพ Lv.${state.level} · ${state.water.name}` : `รอบถัดไป · ${state.water.name}`);
  writeText(summary.querySelector("[data-buff-map-time]"), time);
  for (const card of document.querySelectorAll("#bookGrid [data-water]")) {
    const badge = card.querySelector(".water-buff");
    const visible = state.active && card.dataset.water === state.water.id;
    if (badge.hidden === visible) badge.hidden = !visible;
    if (!visible) continue;
    if (badge.dataset.level !== String(state.level)) badge.dataset.level = state.level;
    writeText(badge.querySelector("b"), "Lv." + state.level);
    writeText(badge.querySelector("small"), time);
  }
}
export function guide(id, rarity = "all", query = "", anchor = 0) {
  const tools = `<label class="search-field">${icon("search")}<input type="search" id="guideSearch" aria-label="ค้นหาปลาในแหล่งน้ำ" placeholder="ค้นหาชื่อปลา" value="${esc(query)}"></label>
    <select id="guideRarity" aria-label="กรองคู่มือปลาตามระดับ">${rarityOptions()}</select>`;
  const {body, list} = horizontalPanel("คู่มือปลา · " + waterById(id).name, tools, "guide-grid", rows =>
    rows.length ? rows.map(f => card({ ...f, location:id })).join("") : '<p class="empty-text">ไม่พบปลาที่ตรงกับการค้นหา</p>', {initialAnchor: anchor});
  const species = [...fishAt(id)].sort(compareGuideFish);
  const filtered = () => species.filter(f => (rarity === "all" || f.rarity === rarity) && f.name.includes(query.trim()));
  $("guideRarity").value = rarity;
  syncStyledSelect($("guideRarity"));
  list.update(filtered());
  $("guideSearch").oninput = e => { query = e.target.value; list.update(filtered(), true); };
  $("guideRarity").onchange = e => { rarity = e.target.value; list.update(filtered(), true); };
  body.onclick = e => {
    const button = e.target.closest("[data-species]");
    if (!button) return;
    const index = list.anchor;
    showFish({ ...species.find(f => f.name === button.dataset.species), location:id },
      () => guide(id, rarity, query, index), { closeReturnsToBack: true });
  };
}
export function showQuests() {
  sound("quest");
  const tools = `<button class="soft-btn" id="rerollBtn">${icon("arrow-repeat")} สุ่มภารกิจใหม่</button>`;
  const {pages} = pagedPanel("ภารกิจของฉัน", tools, "quest-grid", rows => rows.map(q => {
    const target = Math.max(1, Number(q.target) || 1), done = Math.min(target, Number(q.progress || 0));
    return `<div class="quest-item"><b>${esc(q.description || q.desc)}</b>
      <div class="quest-meta"><span>${num(q.rewardMoney)} G · ${num(q.rewardXP)} XP</span><small>${num(done)} / ${num(target)}</small></div>
      <progress value="${done}" max="${target}" aria-label="ความคืบหน้าภารกิจ"></progress></div>`;
  }).join(""));
  const refresh = () => pages.update(quests().filter(q => !q.completed), true);
  refresh(); updateTimers();
  $("rerollBtn").onclick = async () => {
    if (await reroll()) { refresh(); updateTimers(); toast("สุ่มภารกิจใหม่แล้ว"); }
  };
}
function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  return (h ? `${h}:` : "") + `${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
export function updateTimers() {
  renderLocationBuffs();
  const rerollButton = $("rerollBtn");
  if (rerollButton) {
    const ms = rerollRemaining();
    rerollButton.disabled = !!ms;
    rerollButton.textContent = ms ? "สุ่มใหม่ได้ใน " + countdown(ms) : "สุ่มภารกิจใหม่";
  }
}
