import { card, esc, filterButtons, icon, num } from "./art.js";
import { fishAt, locationList, sceneUrl, waterById } from "./locationตกปลา.js";
import { quests, reroll, rerollRemaining, tournament } from "./progression.js";
import { closePanel, panel, showFish, toast } from "./ui.js";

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
  const body = panel("เลือกจุดตกปลา", `<div class="water-grid">${locationList.map(w =>
    `<button class="water-choice${w.id === current ? " chosen" : ""}" data-water="${w.id}" aria-pressed="${w.id === current}">
      <img loading="lazy" src="${sceneUrl(w.id)}" alt=""><span><strong>${esc(w.name)}</strong><small>${esc(w.habitat)} · ${num(fishAt(w.id).length)} ชนิด</small></span>
      ${w.id === current ? icon("check-circle") : ""}</button>`).join("")}</div>`, {wide:true});
  body.onclick = event => {
    const btn = event.target.closest("[data-water]");
    if (btn) { choose(btn.dataset.water); closePanel(); }
  };
}
export function guide(id, rarity = "all", query = "") {
  const body = panel("คู่มือปลา · " + waterById(id).name, `<label class="search-field"><i class="icon i-search" aria-hidden="true"></i><input type="search" id="guideSearch" aria-label="ค้นหาปลาในแหล่งน้ำ" placeholder="ค้นหาชื่อปลา" value="${esc(query)}"></label>
    <div class="filters" id="guideFilters"></div><div id="guideResults" class="modal-grid"></div>`, {wide:true});
  function render() {
    $("guideFilters").innerHTML = filterButtons(rarity);
    const rows = fishAt(id).filter(f => (rarity === "all" || f.rarity === rarity) && f.name.includes(query.trim()));
    $("guideResults").innerHTML = rows.length ? rows.map(f => card(f)).join("") : `<p class="empty-text">ไม่พบปลาที่ตรงกับการค้นหา</p>`;
  }
  render();
  $("guideSearch").oninput = e => { query = e.target.value; render(); };
  body.onclick = e => {
    const filter = e.target.closest("[data-filter]");
    if (filter) { rarity = filter.dataset.filter; render(); return; }
    const button = e.target.closest("[data-species]");
    if (button) showFish({ ...fishAt(id).find(f => f.name === button.dataset.species), location:id }, () => guide(id, rarity, query));
  };
}
function questItem(q, showReward = false) {
  const target = Math.max(1, Number(q.target) || 1);
  const done = Math.min(target, Number(q.progress || 0));
  return `<div class="quest-item"><b>${esc(q.description || q.desc)}</b>
    <div class="quest-meta"><span>${showReward ? `${num(q.rewardMoney)} G · ${num(q.rewardXP)} XP` : "ความคืบหน้า"}</span><small>${num(done)} / ${num(target)}</small></div>
    <progress value="${done}" max="${target}" aria-label="ความคืบหน้าภารกิจ"></progress></div>`;
}
export function renderQuestPreview() {
  $("questPreview").innerHTML = quests().filter(q => !q.completed).slice(0,2).map(q => questItem(q)).join("");
}
export function showQuests() {
  panel("ภารกิจของฉัน", `<div class="quest-list">${quests().filter(q => !q.completed).map(q => questItem(q, true)).join("")}</div>
    <button class="soft-btn wide-btn" id="rerollBtn">${icon("arrow-repeat")} สุ่มภารกิจใหม่</button>`);
  updateTimers();
  $("rerollBtn").onclick = async () => {
    if (await reroll()) { showQuests(); toast("สุ่มภารกิจใหม่แล้ว"); }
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
  if ($("tourClock")) {
    const next = new Date();
    next.setHours(24,0,0,0);
    $("tourClock").textContent = countdown(next.getTime() - Date.now());
  }
}
export function showTour() {
  const data = tournament();
  const rows = data.quests.map(q => {
    const many = q.type === "multiLocationRarity";
    const target = many ? locationList.length : q.target;
    const progress = Math.min(target, Number(q.progress) || 0);
    const parts = many ? `<details><summary>ดูความคืบหน้าแต่ละแหล่ง</summary><ul>${locationList.map(w => `<li>${esc(w.name)} · ${num(q.locationProgress?.[w.id])}/${q.targetPerLocation}</li>`).join("")}</ul></details>` : "";
    return `<div class="quest-item"><b>${q.completed ? icon("check-circle") : ""} ${esc(q.desc)}</b>
      <div class="quest-meta"><span>+${num(q.rewardPoints)} แต้ม</span><small>${num(progress)} / ${num(target)}</small></div>
      <progress value="${progress}" max="${target}" aria-label="ความคืบหน้าทัวร์นาเมนต์"></progress>${parts}</div>`;
  });
  const players = [
    { name:window.gameAuth?.profile?.username || "คุณ", points:data.points },
    ...(data.leaderboard || []).filter(p => p.userId !== data.playerUserId).map(p => ({name:p.username || p.name, points:p.points}))
  ].sort((a,b) => b.points - a.points);
  panel("ทัวร์นาเมนต์", `<div class="tour-summary">${icon("trophy")} <strong>${num(data.points)} แต้ม</strong></div>
    <p>ภารกิจรายวันชุดถัดไปใน <b id="tourClock" class="mono"></b></p>${rows.join("")}
    <h3 class="subhead">อันดับบนอุปกรณ์นี้</h3><ol class="leaderboard">${players.map(p => `<li>${esc(p.name)} · ${num(p.points)} แต้ม</li>`).join("")}</ol>`);
  updateTimers();
}
