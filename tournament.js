import { esc, icon, num } from "./js/art.js";
import { sound } from "./js/audio.js";
import { locationList } from "./js/locations.js";
import { paginate } from "./js/pagination.js";
import { tournament } from "./js/progression.js";
import { initUI, panel } from "./js/ui.js";

export function initTournament(root = document) {
  initUI();
  const $ = id => root.querySelector("#" + id);
  const grid = $("tourGrid");
  const glyphs = { catchRarity:"stars", catchLocation:"geo-alt", catchStatus:"award", multi:"rulers", multiLocationRarity:"map" };
  let tab = "challenges", data, resetAt;

  const targetOf = q => q.type === "multiLocationRarity" ? locationList.length : q.target;
  function challengeCard(q) {
    const target = targetOf(q);
    const progress = Math.min(target, q.progress || 0);
    return `<button class="challenge-card" data-challenge="${esc(q.id)}">
      <span class="challenge-top"><span class="tile-icon">${icon(q.completed ? "check-circle" : glyphs[q.type] || "bullseye")}</span>
      <span class="points">+${num(q.rewardPoints)} แต้ม</span></span>
      <strong>${esc(q.desc)}</strong><span class="challenge-progress">${q.completed ? "สำเร็จแล้ว" : "ความคืบหน้า"} <b>${num(progress)} / ${num(target)}</b></span>
      <progress max="${target}" value="${progress}" aria-label="ความคืบหน้า"></progress></button>`;
  }
  function standings() {
    const player = { name: window.gameAuth?.profile?.username || "คุณ", points:data.points, self:true };
    return [player, ...(data.leaderboard || []).filter(p => p.userId !== data.playerUserId)
      .map(p => ({name:p.username || p.name || "นักตกปลา", points:Number(p.points) || 0}))].sort((a,b) => b.points - a.points);
  }
  const pager = paginate(grid, $("tourPager"), (items, first) => {
    grid.innerHTML = tab === "challenges" ? items.map(challengeCard).join("") : items.map((p,i) =>
      `<article class="standing${p.self ? " self" : ""}"><span class="rank">${num(first+i+1)}</span><strong>${esc(p.name)}</strong>
       <span>${num(p.points)} แต้ม</span></article>`).join("");
  });
  function refresh(resetPage = false) {
    data = tournament();
    const next = new Date();
    next.setHours(24,0,0,0);
    resetAt = next.getTime();
    $("tourPoints").textContent = num(data.points);
    const challenges = tab === "challenges";
    $("challengeTab").setAttribute("aria-pressed", String(challenges));
    $("standingTab").setAttribute("aria-pressed", String(!challenges));
    grid.dataset.list = tab;
    const players = standings();
    $("tourSummary").textContent = challenges ? `สำเร็จ ${data.quests.filter(q => q.completed).length} / ${data.quests.length}` : `${num(players.length)} ผู้เล่น`;
    pager.update(challenges ? data.quests : players, resetPage);
  }
  function tick() {
    if (Date.now() >= resetAt) refresh(true);
    const seconds = Math.max(0, Math.ceil((resetAt - Date.now())/1000));
    const time = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n => String(n).padStart(2,"0")).join(":");
    $("tourClock").textContent = time;
    $("tourClock").dateTime = "PT" + seconds + "S";
  }
  function select(next) {
    if (next === tab) return;
    tab = next;
    sound(next === "standings" ? "podium" : "page");
    refresh(true);
  }
  $("challengeTab").onclick = () => select("challenges");
  $("standingTab").onclick = () => select("standings");
  grid.onclick = e => {
    const button = e.target.closest("[data-challenge]");
    if (!button) return;
    const q = data.quests.find(q => String(q.id) === button.dataset.challenge);
    if (!q) return;
    sound("quest");
    const count = targetOf(q);
    const locations = q.type === "multiLocationRarity" ? `<dl class="area-progress">${locationList.map(w => `<div><dt>${esc(w.name)}</dt><dd>${num(q.locationProgress?.[w.id])} / ${num(q.targetPerLocation)}</dd></div>`).join("")}</dl>` : "";
    panel("ภารกิจรายวัน", `<h3>${esc(q.desc)}</h3><p>รางวัล ${num(q.rewardPoints)} แต้ม · ทำได้ ${num(q.progress)} / ${num(count)}</p>${locations}
      <a class="primary-btn wide-btn" href="#game">ไปตกปลา ${icon("arrow-right")}</a>`);
  };
  window.addEventListener("storage", e => { if (e.key === "tournamentData" || e.key === null) refresh(); });
  window.addEventListener("pageshow", e => { if (e.persisted) refresh(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); tick(); } });
  // In the SPA catches, sales and quests can change without any navigation.
  document.addEventListener("club-save", () => refresh());
  document.addEventListener("club-route", event => {
    if (event.detail.page === "tournament") { refresh(); tick(); }
  });
  refresh(true); tick();
  setInterval(tick, 1000);
  return { activate() { refresh(); tick(); } };
}
