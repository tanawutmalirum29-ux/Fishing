import { esc, icon, num } from "./art.js";
import { aquarium, islandScene } from "./island-art.js";
import { friendRequest } from "./online.js";
import { portraitSrc } from "./profiles.js";
import { seasonLabel } from "./rank-season.js";

const face = person => `<img class="friend-face" src="${esc(portraitSrc(person.avatar))}" alt="">`;
const action = (op,label,code="") =>
  `<button type="button" class="soft-btn" data-social="${op}" data-code="${esc(code)}">${label}</button>`;
const notices = {offline:"ต้องเชื่อมต่อเซิร์ฟเวอร์จัดอันดับเพื่อเล่นกับเพื่อน เกาะและตู้ปลาของคุณยังเล่นได้ตามปกติ",
  linked:"มีคำขอหรือเป็นเพื่อนกันอยู่แล้ว",full:"รายชื่อหรือคำขอเต็มแล้ว (สูงสุด 20 คน)",
  invalid:"ตรวจสอบรหัสเพื่อนหรือกดรีเฟรชเพื่อดูคำขอล่าสุด"};
const stats = p => `${num(p.rp)} RP · จับได้ ${num(p.landed)} ตัว · สำเร็จ ${p.missions} ภารกิจ`;
function friendList(data) {
  if (!data.code) return `<h3>เปิดเกาะให้เพื่อนมาเยี่ยม</h3>
    <p>สร้างรหัสแล้วส่งให้เพื่อน เมื่อรับคำขอแล้วจึงจะเห็นเกาะ ตู้ปลา และสถิติฤดูกาลของกันและกัน ชื่อในเกมและรูปจะแสดงในคำขอ</p>
    <p>เพื่อนและรหัสผูกกับอันดับบนเบราว์เซอร์นี้ ทุกบัญชีในเบราว์เซอร์เดียวกันใช้รายชื่อร่วมกัน
      กดอัปเดตเกาะเมื่ออยากแชร์การเปลี่ยนแปลง ปิดการแชร์เพื่อลบข้อมูลเกาะที่แชร์และรายชื่อเพื่อน</p>
    ${action("publish","เปิดแชร์และสร้างรหัสเพื่อน")}`;
  return `<div class="island-line"><div><small>รหัสของฉัน</small><strong class="friend-code">${esc(data.code)}</strong></div>
      ${action("copy","คัดลอก")}${action("list","รีเฟรช")}</div>
    <form id="addFriend"><input name="invite" aria-label="รหัสเพื่อน" placeholder="รหัสเพื่อน 12 ตัว" maxlength="12" required
      autocapitalize="characters" autocomplete="off" spellcheck="false">
      <button class="primary-btn">ส่งคำขอ</button></form>
    ${data.pending.map(p=>`<article class="island-line">${face(p)}
      <div><b>${esc(p.name)}</b><small>${p.incoming ? "ขอเป็นเพื่อน" : "รอตอบรับ"} · ${esc(p.code)}</small></div>
      ${p.incoming ? action("accept","รับ",p.code) : ""}${action("remove",p.incoming ? "ปฏิเสธ" : "ยกเลิก",p.code)}</article>`).join("")}
    <h3>แข่งกับเพื่อน · ${seasonLabel(data.season)}</h3>
    <p>เรียงตาม RP ที่เซิร์ฟเวอร์ยืนยันในฤดูกาลนี้ แตะชื่อเพื่อเยี่ยมชมเกาะที่แชร์ล่าสุด</p>
    ${data.players.map((p,i) => `<button class="friend-player island-line" data-social="visit" data-code="${esc(p.code)}">
      <b>${i+1}</b>${face(p)}<div>${esc(p.name)}${p.code===data.code ? " (ฉัน)" : ""}<small>${stats(p)}</small></div>
      ${icon("chevron-right")}</button>`).join("")}
    <p>ใช้รหัสร่วมกันทุกบัญชีบนเบราว์เซอร์นี้ กดอัปเดตเพื่อแชร์ชื่อ รูป เกาะ และตู้ปลาปัจจุบันกับเพื่อน</p>
    <div class="island-line">${action("publish","อัปเดตเกาะที่แชร์")}${action("disable","ปิดการแชร์")}</div>`;
}

export function showFriends(root) {
  let data, pending = false;
  function render(note="") {
    root.innerHTML = `<p class="island-note" role="status" ${note ? "" : "hidden"}>${esc(note)}</p>` +
      (data ? friendList(data) : action("list","ลองเชื่อมต่ออีกครั้ง"));
    const form = root.querySelector("form");
    if (form) form.onsubmit = e => {
      e.preventDefault();
      request("invite",form.elements.invite.value.trim().toUpperCase());
    };
  }
  async function request(op,target) {
    if (pending) return;
    pending = true;
    root.innerHTML = '<p role="status">กำลังเชื่อมต่อ…</p>';
    const response = await friendRequest(op,target);
    pending = false;
    if (!root.isConnected || !document.getElementById("clubDialog").open) return;
    if (response.error) {
      render(notices[response.error] || "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง");
      return;
    }
    data = response;
    render(({publish:"แชร์เกาะล่าสุดแล้ว",disable:"ปิดการแชร์แล้ว",invite:"ส่งคำขอแล้ว",
      accept:"เพิ่มเพื่อนแล้ว",remove:"ลบออกแล้ว"})[op]);
  }
  root.onclick = async e => {
    const button = e.target.closest("[data-social]");
    if (!button || pending) return;
    const {social,code} = button.dataset;
    if (social === "copy") {
      try { await navigator.clipboard.writeText(data.code); button.textContent = "คัดลอกแล้ว"; }
      catch { button.textContent = "จดรหัสด้านซ้าย"; }
    } else if (social === "visit") {
      const p = data.players.find(p => p.code === code);
      const me = data.players.find(p => p.code === data.code);
      root.innerHTML = `<div class="island-line">${face(p)}<div><b>${esc(p.name)}</b><small>${stats(p)}</small></div>
        ${action("back","ย้อนกลับ")}</div>
        ${p !== me ? `<p>สถิติฉัน · ${stats(me)}</p>` : ""}
        ${islandScene(p.view)}${aquarium(p.view)}
        <p>${esc(p.view.tank.join(" · "))}</p>
        ${p !== me ? action("unfriend","ลบเพื่อน",code) : ""}`;
    } else if (social === "back") render();
    else if (social === "disable" || social === "unfriend") {
      const all = social === "disable";
      root.innerHTML = `<h3>${all ? "ปิดแชร์และลบรหัส เกาะที่แชร์ และเพื่อนทั้งหมด" : "ลบเพื่อนคนนี้"}?</h3>
        <p>เกาะในเซฟและคะแนนอันดับยังอยู่</p>
        ${action("back","ยกเลิก")}${action(all ? "confirmDisable" : "remove","ยืนยันการลบ",code)}`;
    } else request(social === "confirmDisable" ? "disable" : social,code);
  };
  request("list");
}
