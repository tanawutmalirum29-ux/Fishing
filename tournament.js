import { esc, icon, num } from "./js/art.js";
import { sound } from "./js/audio.js";
import { equipped, skinArt, skinHue, skinLuck, skinTheme, rods } from "./js/equipment.js";
import { fishingPool, rarities } from "./js/locations.js";
import { riftOpen, riftWater, riftRates, RIFT_COST } from "./js/rift.js";
import { missions, missionCount, podium, rewardFor, seasonEnd, seasonLabel, standing, tiers } from "./js/rank-season.js";
import { changeSave, equipSkin, game, redeemPearl } from "./js/save.js";
import { horizontalList } from "./js/horizontal-list.js";
import { closePanel, initUI, panel, toast } from "./js/ui.js";
import { enterRift } from "./game.js";

const rankNames = [...tiers.map(t => t.name), "Poseidon"];
function badgePosition(name) {
  const index = Math.max(0, rankNames.indexOf(name));
  return `${(index % 4) * 100 / 3}% ${index < 4 ? 0 : 100}%`;
}
function rankBadge(name) {
  return `<span class="rank-badge" aria-hidden="true" style="background-position:${badgePosition(name)}"></span>`;
}
function rewardText(r) {
  const items = [num(r.gold) + " G", "เหยื่อ " + num(r.bait)];
  if (r.skin) items.push("สกิน" + rarities[r.skin]);
  if (r.tickets) items.push("ตั๋ว " + r.tickets + " ใบ");
  return items.join(" · ");
}
function countdown(ms) {
  const s = Math.max(0,Math.ceil(ms/1000));
  const days = Math.floor(s/86400);
  return (days ? days + " วัน " : "") + [Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(v => String(v).padStart(2,"0")).join(":");
}
function riftDialog() {
  const run = game.rift;
  const open = riftOpen(run);
  const { rod,lure } = equipped(game.tackle);
  const fits = fishingPool(riftWater.id,rod,lure,null).total > 0;
  const tickets = game.rankWallet.tickets;
  const allowed = open || (fits && tickets >= RIFT_COST);
  const body = panel(riftWater.name, `<img class="rift-panorama" src="./assets/scenes/rift.webp" alt="ซากวิหารใต้สมุทรและทะเลเรืองแสง">
    <p>ใช้ 3 ตั๋วเปิดรอบ · 10 โอกาสภายใน 24 ชั่วโมง</p>
    <p class="rank-note">ทุกครั้งรวมการลองใหม่ใช้ 1 โอกาส ฟรีเหยื่อ · รับปลาและ EXP ตามปกติ · 0 RP</p>
    <dl class="detail-list">${Object.entries(riftRates).map(([r,n]) => `<div><dt>${rarities[r]}</dt><dd>${n}%</dd></div>`).join("")}</dl>
    <p>${open ? `รอบปัจจุบันเหลือ ${run.left} ครั้ง · หมดเวลาใน ${countdown(run.expiresAt-Date.now())}` : `ตั๋วสะสม ${tickets} ใบ · ${fits ? "อุปกรณ์พร้อม" : "เปลี่ยนเบ็ดให้รองรับปลาครบทั้ง 5 ระดับ เช่น ไฟเบอร์"}`}</p>
    <div class="dialog-actions"><a class="soft-btn" href="#shop">ร้านอุปกรณ์</a><button class="primary-btn" id="openRift" ${allowed ? "" : "disabled"}>${open ? "กลับเข้ารอบเดิม" : "ใช้ 3 ตั๋วเข้าด่าน"}</button></div>`);
  body.querySelector("#openRift").onclick = async e => {
    e.currentTarget.disabled = true;
    closePanel();
    await enterRift();
  };
}
function skinsDialog(selectedRod = game.tackle.rod) {
  const { tackle,rankWallet } = game;
  const worn = tackle.skinByRod[selectedRod];
  const body = panel("สกินเบ็ดประจำฤดูกาล", `<label class="setting">ติดตั้งบนเบ็ด<select id="skinRod">${rods.filter(r => tackle.ownedRods.includes(r.id)).map(r =>
    `<option value="${r.id}" ${r.id === selectedRod ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
    ${tackle.skins.length ? tackle.skins.map(s => `<button class="skin-option soft-btn" data-skin="${esc(s.key)}" aria-pressed="${s.key === worn}">
      <img src="${skinArt(s)}" style="filter:hue-rotate(${skinHue(s.season)}deg)" alt=""><span>${skinTheme(s.season)} · ${rarities[s.tier]}<small>${seasonLabel(s.season)} · โชค +${skinLuck[s.tier]}%</small></span></button>`).join("") :
    `<div class="skin-empty"><img src="./assets/season/rod-rare.webp" alt=""><p>จบฤดูกาลที่ Diamond ขึ้นไปเพื่อรับสกินชิ้นแรก</p></div>`}
    <div class="dialog-actions"><button class="soft-btn" id="removeSkin" ${worn ? "" : "disabled"}>ถอดสกิน</button></div>
    <p class="rank-note">เศษสกิน ${num(rankWallet.shards)} ชิ้น · 3 ชิ้นแลกตรามุกประดับชื่อ</p>
    <button class="soft-btn" id="pearl" ${rankWallet.pearl || rankWallet.shards < 3 ? "disabled" : ""}>${rankWallet.pearl ? "ติดตรามุกแล้ว" : "แลกตรามุก"}</button>`);
  body.querySelector("#skinRod").onchange = e => skinsDialog(e.target.value);
  const view = body.querySelector("#pearl");
  let busy = false;
  body.onclick = async e => {
    const item = e.target.closest("[data-skin],#removeSkin,#pearl");
    if (!item || busy || item.disabled) return;
    busy = true;
    body.querySelectorAll("[data-skin],#removeSkin,#pearl").forEach(button => { button.disabled = true; });
    try {
      const applied = item.id === "pearl" ? await redeemPearl() : await equipSkin(selectedRod,item.dataset.skin || null);
      if (!applied) toast("รายการเปลี่ยนไปแล้ว กรุณาเลือกอีกครั้ง");
      else if (item.id === "pearl") toast("ติดตรามุกข้างชื่อในอันดับแล้ว");
      else toast(item.dataset.skin ? "ติดตั้งสกินเบ็ดแล้ว" : "ถอดสกินเบ็ดแล้ว");
    } catch {
      toast("บันทึกการเปลี่ยนแปลงไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      // A pending save must not reopen a dialog that the player has left.
      if (body.querySelector("#pearl") === view && body.closest("dialog").open) skinsDialog(selectedRod);
    }
  };
}
export function initTournament(root = document) {
  initUI();
  const at = id => root.querySelector("#" + id);
  const grid = at("tourGrid");
  let tab = "standings", lastBoardTick = -1, settling = false;
  const rail = horizontalList(grid, items => { grid.innerHTML = items.join(""); });

  function refresh(reset = false) {
    if (!root.isConnected) return;
    const now = Date.now(), season = game.season;
    const { board,place,reward,needed,next,cutoff } = standing(season,now);
    at("seasonNumber").textContent = seasonLabel(season.id) + " · คู่แข่งจำลอง";
    at("rankName").textContent = reward.name;
    at("rankBadge").style.backgroundPosition = badgePosition(reward.name);
    at("tourPoints").textContent = num(season.rp);
    at("rankPosition").textContent = (place ? "อันดับจำลอง #" + num(place) : "ยังไม่มีอันดับ") + " · " +
      (needed ? "อีก " + num(needed) + " RP ถึง " + next : "ครองสิทธิ์ Top 100");
    at("ticketStock").textContent = riftOpen(game.rift) ? `รอบเดิม · เหลือ ${game.rift.left}/10 ครั้ง` : `ตั๋ว ${num(game.rankWallet.tickets)} / 3 ใบ`;
    at("skinCount").textContent = num(game.tackle.skins.length) + " ชิ้น";
    for (const b of root.querySelectorAll("[data-tab]")) b.setAttribute("aria-pressed",String(tab === b.dataset.tab));
    const summary = at("tourSummary");
    let cards;
    if (tab === "standings") {
      summary.textContent = "คู่แข่งจำลอง · เข้า Top 100 " + num(Math.max(5000,cutoff+1)) + " RP";
      cards = board.map((p,i) => `<article class="standing${p.self ? " self" : ""}"><span class="rank">${i+1}</span><strong>${p.self && game.rankWallet.pearl ? "✦ " : ""}${esc(p.name)}</strong><span>${num(p.rp)} RP</span></article>`);
      if (!cards.length) cards.push('<article class="standing">จับปลาตัวแรกเพื่อเริ่มฤดูกาล</article>');
    } else if (tab === "missions") {
      summary.textContent = "สำเร็จแล้วรับ RP อัตโนมัติ · รวม " + num(missions.reduce((sum,m) => sum + m.rp,0)) + " RP";
      cards = missions.map((m,i) => {
        const n = Math.min(m.target,missionCount(season,m));
        return `<button class="challenge-card" data-mission="${i}"><span class="challenge-top"><span class="tile-icon">${icon(n===m.target ? "check-circle" : "bullseye")}</span><span class="points">+${m.rp} RP</span></span>
          <strong>${m.name}</strong><span class="challenge-progress">${n===m.target ? "รับแล้ว" : "ความคืบหน้า"} <b>${n} / ${m.target}</b></span><progress value="${n}" max="${m.target}" aria-label="${m.name}"></progress></button>`;
      });
    } else if (tab === "rewards") {
      summary.textContent = season.landed ? "รับหนึ่งชุดตามอันดับเมื่อปิดฤดูกาล" : "จับปลาสำเร็จอย่างน้อย 1 ตัวเพื่อรับรางวัลปิดฤดูกาล";
      cards = [...tiers,...podium].map(r => `<article class="rank-reward${season.landed && r === reward ? " current-reward" : ""}"><div class="reward-art">${rankBadge(r.name)}${r.skin ? `<img src="${skinArt({tier:r.skin})}" style="filter:hue-rotate(${skinHue(season.id)}deg)" alt="">` : ""}</div><div><strong>${r.name} ${r.label || ""}</strong><small>${r.label ? "Top " + r.label + " · 5,000 RP ขึ้นไป" : num(r.min) + " RP"}</small><p>${rewardText(r)}</p></div></article>`);
    } else {
      summary.textContent = "ผลปิดฤดูกาลบนเครื่องนี้";
      cards = game.rankWallet.history.map(h => `<article class="rank-reward">${rankBadge(h.rank)}<div><small>${seasonLabel(h.id)} · #${num(h.place)}</small><strong>${esc(h.rank)} · ${num(h.rp)} RP</strong><p>รับแล้ว · ${rewardText(rewardFor(h.rp,h.place))}</p></div></article>`);
      if (!cards.length) cards.push('<article class="rank-reward"><div><strong>ฤดูกาลแรกของคุณ</strong><p>ผลอันดับและรางวัลจะบันทึกที่นี่เมื่อปิดฤดูกาล</p></div></article>');
    }
    grid.dataset.list = tab;
    rail.update(cards,reset);
  }
  function tick() {
    if (!root.isConnected || document.hidden) return;
    const now = Date.now(), left = seasonEnd(game.season.id) - now;
    at("tourClock").textContent = countdown(left);
    if (left <= 0 && !settling) {
      settling = true;
      changeSave(() => {}).catch(() => toast("บันทึกผลฤดูกาลไม่สำเร็จ กรุณาลองอีกครั้ง")).finally(() => { settling = false; });
    } else if (tab === "standings" && Math.floor(now/15000) !== lastBoardTick) {
      lastBoardTick = Math.floor(now/15000);
      refresh();
    }
  }
  for (const b of root.querySelectorAll("[data-tab]")) b.onclick = () => { tab=b.dataset.tab; sound("page"); refresh(true); };
  grid.onclick = e => {
    const b = e.target.closest("[data-mission]");
    if (!b) return;
    const m = missions[Number(b.dataset.mission)];
    const completed = missionCount(game.season,m) >= m.target;
    panel("ภารกิจฤดูกาล",`<h3>${m.name}</h3><p>รางวัล +${m.rp} RP · ${Math.min(m.target,missionCount(game.season,m))} / ${m.target}</p><p>${completed ? "รับ RP ของภารกิจนี้แล้ว" : "เมื่อครบเป้าหมายจะรับ RP ให้อัตโนมัติ"}</p><a class="primary-btn wide-btn" href="#game">ไปตกปลา</a>`);
  };
  at("riftDoor").onclick = riftDialog;
  at("skinDesk").onclick = () => skinsDialog();
  document.addEventListener("club-save",() => refresh());
  document.addEventListener("visibilitychange",tick);
  setInterval(tick,1000);
  refresh(true); tick();
  return { activate() { refresh(); tick(); } };
}
