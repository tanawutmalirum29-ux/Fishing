import { sound } from "./audio.js";
import { card, esc, rarityOptions, icon, num } from "./art.js";
import { fishAt, locationList, sceneUrl, waterById } from "./locations.js";
import { quests, reroll, rerollRemaining } from "./progression.js";
import { closePanel, pagedPanel, panel, showFish, toast } from "./ui.js";
import { syncStyledSelect } from "./controls.js";

const $ = id => document.getElementById(id);
export function showHelp() {
  panel("วิธีตกปลา", `<ol class="how-to">
    <li><b>เลือกจุดตกปลา</b><p>แตะ “เปลี่ยนจุด” เพื่อเลือกแหล่งน้ำ แต่ละแห่งมีปลาให้ค้นพบต่างกัน</p></li>
    <li><b>เหวี่ยงเบ็ดแล้วรอทุ่นจม</b><p>กดปุ่มเหวี่ยงเบ็ดหรือ Space ใช้ 300 G ต่อครั้ง เมื่อปลากินเบ็ด แถบจังหวะจะปรากฏ</p></li>
    <li><b>เย่อปลาในช่วงสีเขียว</b><p>กดเมื่อเข็มทับแถบลายสีเขียวให้ครบตามจำนวนจังหวะ ปลาหายากต้องเย่อหลายครั้ง</p></li>
    <li><b>เก็บปลาหรือขาย</b><p>ปลาที่จับได้จะเข้าคลังและบันทึกในพิพิธภัณฑ์ ขายปลาในคลังเพื่อรับเงินสำหรับรอบต่อไป</p></li>
  </ol><button class="primary-btn wide-btn" id="gotIt">พร้อมแล้ว</button>`);
  $("gotIt").onclick = closePanel;
}
export function chooseLocation(current, choose) {
  const {body, pages} = pagedPanel("เลือกจุดตกปลา", "", "water-grid", rows => rows.map(w =>
    `<button class="water-choice${w.id === current ? " chosen" : ""}" data-water="${w.id}" aria-label="${esc(w.name)}" aria-pressed="${w.id === current}">
      <span class="water-thumb"><img loading="lazy" src="${sceneUrl(w.id)}" alt=""></span>
      <span class="water-name">${esc(w.name)}</span>
      ${w.id === current ? icon("check-circle") : ""}</button>`).join(""), locationList.findIndex(w => w.id === current));
  pages.update(locationList);
  body.onclick = e => {
    const btn = e.target.closest("[data-water]");
    if (btn) { choose(btn.dataset.water); closePanel(); }
  };
}
export function guide(id, rarity = "all", query = "", first = 0) {
  const tools = `<label class="search-field">${icon("search")}<input type="search" id="guideSearch" aria-label="ค้นหาปลาในแหล่งน้ำ" placeholder="ค้นหาชื่อปลา" value="${esc(query)}"></label>
    <select id="guideRarity" aria-label="กรองคู่มือปลาตามระดับ">${rarityOptions()}</select>`;
  const {body, pages} = pagedPanel("คู่มือปลา · " + waterById(id).name, tools, "guide-grid", rows =>
    rows.length ? rows.map(f => card({ ...f, location:id })).join("") : '<p class="empty-text">ไม่พบปลาที่ตรงกับการค้นหา</p>', first);
  const filtered = () => fishAt(id).filter(f => (rarity === "all" || f.rarity === rarity) && f.name.includes(query.trim()));
  $("guideRarity").value = rarity;
  syncStyledSelect($("guideRarity"));
  pages.update(filtered());
  $("guideSearch").oninput = e => { query = e.target.value; pages.update(filtered(), true); };
  $("guideRarity").onchange = e => { rarity = e.target.value; pages.update(filtered(), true); };
  body.onclick = e => {
    const button = e.target.closest("[data-species]");
    if (!button) return;
    const index = pages.first;
    showFish({ ...fishAt(id).find(f => f.name === button.dataset.species), location:id },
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
  const rerollButton = $("rerollBtn");
  if (rerollButton) {
    const ms = rerollRemaining();
    rerollButton.disabled = !!ms;
    rerollButton.textContent = ms ? "สุ่มใหม่ได้ใน " + countdown(ms) : "สุ่มภารกิจใหม่";
  }
}
