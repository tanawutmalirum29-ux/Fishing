import { currentSeason, rankNow, rankConnected, syncRanks } from "./js/online.js";
import { esc, icon, num } from "./js/art.js";
import { portraitSrc, rankPortraits } from "./js/profiles.js";
import { sound } from "./js/audio.js";
import { equipped, skinArt, skinHue, skinLuck, skinTheme, skinRod, catalog } from "./js/equipment.js";
import { fishingPool, rarities } from "./js/locations.js";
import { riftOpen, riftWater, riftRates, RIFT_COST } from "./js/rift.js";
import { missions, missionCount, podium, POSEIDON_MIN_RP, rankNames, rankStarMilestones, historyReward, seasonEnd, seasonLabel, standing, tiers } from "./js/rank-season.js";
import { changeSave, equipSkin, game, redeemPearl } from "./js/save.js";
import { horizontalList } from "./js/horizontal-list.js";
import { closePanel, initUI, panel, toast } from "./js/ui.js";
import { enterRift } from "./game.js";

function badgePosition(name) {
  const index = Math.max(0, rankNames.indexOf(name));
  return `${(index % 4) * 100 / 3}% ${index < 4 ? 0 : 100}%`;
}
function rankBadge(name) {
  return `<span class="rank-badge" aria-hidden="true" style="background-position:${badgePosition(name)}"></span>`;
}
function rankStars(name, count) {
  // ZombiesVsTowers sprite: top row contains five gold stars; the last
  // three rows contain 1–3 rainbow stars with wings, reserved for Poseidon.
  const rainbow = name === "Poseidon";
  return `<span class="${rainbow ? "winged-stars" : "gold-stars"}" style="--star-count:${count}"
    role="img" aria-label="${count} ${rainbow ? "ดาวรุ้งติดปีก" : "ดาวทอง"}"></span>`;
}
function rewardIcons(reward, season, minimum = false) {
  const iconCount = (src, label, count) => `<span title="${label}"><img src="${src}" alt="${label}"><b>${num(count)}${minimum ? "+" : ""}</b></span>`;
  const items = [iconCount("./assets/ui/coin.png","เงิน",reward.gold),
    iconCount("./assets/tackle/bait-pocket.webp","เหยื่อ",reward.bait)];
  if (reward.tickets) items.push(iconCount("./assets/season/rift-ticket.svg","ตั๋ว",reward.tickets));
  if (reward.skin) items.push(`<span class="loot-skin" title="สกิน${rarities[reward.skin]}">
    <img src="${skinArt({tier:reward.skin})}" style="filter:hue-rotate(${skinHue(season)}deg)" alt="สกิน${rarities[reward.skin]}"></span>`);
  return `<span class="rank-loot">${items.join("")}</span>`;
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
export function skinsDialog(selectedRod = game.tackle.rod) {
  const { tackle,rankWallet } = game;
  const worn = tackle.skinByRod[selectedRod];
  const body = panel("สกินเฉพาะรุ่นเบ็ด", `<label class="setting">เลือกเบ็ดที่มีอยู่<select id="skinRod">${catalog.rod.filter(r => tackle.ownedRods.includes(r.id)).map(r =>
    `<option value="${r.id}" ${r.id === selectedRod ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>
    <p class="rank-note">สกินแต่ละแบบออกแบบให้ใช้กับเบ็ดเพียงรุ่นเดียว ไม่สามารถย้ายไปเบ็ดอื่นได้</p>
    ${tackle.skins.length ? tackle.skins.map(s => {
      const target = catalog.rod.find(r => r.id === skinRod[s.tier]);
      const compatible = target?.id === selectedRod;
      return `<button type="button" class="skin-option soft-btn${compatible ? "" : " incompatible"}" data-skin="${esc(s.key)}"
        aria-pressed="${compatible && s.key === worn}" ${compatible ? "" : 'disabled aria-disabled="true"'}>
        <img src="${skinArt(s)}" style="filter:hue-rotate(${skinHue(s.season)}deg)" alt="">
        <span>${skinTheme(s.season)} · ${rarities[s.tier]}
          <small>เฉพาะเบ็ด${esc(target?.name || "")} · ${seasonLabel(s.season)} · โชค +${skinLuck[s.tier]}%${compatible ? "" : " · ใช้กับเบ็ดนี้ไม่ได้"}</small>
        </span></button>`;
    }).join("") : `<div class="skin-empty"><img src="./assets/season/rod-rare.webp" alt="">
       <p>จบฤดูกาลที่ Diamond ขึ้นไปเพื่อรับสกินชิ้นแรก</p></div>`}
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
      if (!applied) toast("สกินนี้ไม่ใช่ของเบ็ดที่เลือก หรือรายการเปลี่ยนไปแล้ว");
      else if (item.id === "pearl") toast("ติดตรามุกข้างชื่อในอันดับแล้ว");
      else toast(item.dataset.skin ? "ติดตั้งสกินประจำรุ่นแล้ว" : "ถอดสกินเบ็ดแล้ว");
    } catch {
      toast("บันทึกการเปลี่ยนแปลงไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      if (body.querySelector("#pearl") === view && body.closest("dialog").open) skinsDialog(selectedRod);
    }
  };
}

function rankRewardDetails(name) {
  const isPoseidon = name === "Poseidon";
  const band = tiers.find(t => t.name === name);
  if (!isPoseidon && !band) return "";
  const { reward,stage } = standing(currentSeason(),game.onlineRank);
  const current = reward.name === name;
  const goals = isPoseidon
    ? [...podium].reverse().map((p,i) => ({stars:i+1,label:"อันดับ "+p.label}))
    : rankStarMilestones(name).map((rp,i) => ({stars:i+1,label:num(rp)+" RP"}));
  const payouts = isPoseidon ? podium : [band];
  const requirement = isPoseidon
    ? `${num(POSEIDON_MIN_RP)} RP และติด Top 100 · ดาวขึ้นตามอันดับ`
    : `เริ่มที่ ${num(band.min)} RP`;
  return `<div class="rank-detail-crest">
      ${rankBadge(name)}
      <div><strong>${name}</strong><p class="rank-note">${requirement}</p>
      ${current ? `<p class="rank-detail-own">แรงก์ของคุณ · ${stage.stars}/${stage.maxStars} ${isPoseidon ? "ดาวรุ้ง" : "ดาวทอง"}</p>` : ""}</div>
      <button type="button" class="soft-btn rank-detail-close" data-close-rank aria-label="ปิดรายละเอียด">×</button>
    </div>
    <div class="rank-detail-stars"><h3>${isPoseidon ? "ดาวรุ้งติดปีก · ตามอันดับ" : "ดาวทอง · ตาม RP"}</h3>
    <div class="rank-star-steps">${goals.map(goal => {
      const earned = current && stage.stars >= goal.stars;
      return `<div class="rank-star-step${earned ? " earned" : ""}" data-star-type="${isPoseidon ? "rainbow" : "gold"}">
        ${rankStars(name,goal.stars)}<small>${goal.label}</small></div>`;
    }).join("")}</div></div>
    <div class="rank-detail-rewards"><h3>รางวัลเมื่อจบฤดูกาล</h3>
      <div class="rank-payouts">${payouts.map(p => `<div class="rank-payout">
        <strong>${p.label ? "อันดับ "+p.label : name}</strong>
        ${rewardIcons(p,currentSeason().id)}
        ${p.skin ? `<small>เฉพาะเบ็ด${esc(catalog.rod.find(rod => rod.id === skinRod[p.skin]).name)}</small>` : ""}</div>`).join("")}</div></div>
    <div class="rank-portraits"><strong>รูปโปรไฟล์ที่ปลดล็อก</strong>${rankPortraits(name).map(item =>
      `<img src="${portraitSrc(item.id)}" alt="${item.name}" title="${item.name} · ${item.rank}">`).join("")}</div>
    <p class="rank-detail-footnote">รับรางวัลหนึ่งชุดตามอันดับเมื่อปิดฤดูกาล · ต้องจับปลาสำเร็จอย่างน้อย 1 ตัว</p>`;
}
export function initTournament(root = document) {
  initUI();
  const at = id => root.querySelector("#" + id);
  const grid = at("tourGrid");
  let tab = "standings", lastBoardTick = -1, settling = false, selectedRank = null;
  const detail = at("rankDetails");
  const screen = root.matches?.(".rank-screen") ? root : root.querySelector(".rank-screen");
  const showRank = name => {
    selectedRank = name === selectedRank ? null : (rankNames.includes(name) ? name : null);
    detail.hidden = tab !== "rewards" || !selectedRank;
    screen.classList.toggle("has-rank-detail",!detail.hidden);
    detail.innerHTML = detail.hidden ? "" : rankRewardDetails(selectedRank);
    detail.scrollTop = 0;
    for (const card of grid.querySelectorAll("[data-rank]"))
      card.setAttribute("aria-expanded",String(!detail.hidden && card.dataset.rank === selectedRank));
    rail.refresh();
  };
  detail.onclick = e => { if (e.target.closest("[data-close-rank]")) showRank(selectedRank); };
  const rail = horizontalList(grid, items => { grid.innerHTML = items.join(""); }, {
    singlePage:() => grid.dataset.list === "rewards"
  });

  function refresh(reset = false) {
    if (!root.isConnected) return;
    const season = currentSeason();
    const { board,place,reward,needed,next,cutoff,stage } = standing(season,game.onlineRank);
    at("seasonNumber").textContent = seasonLabel(season.id) + (rankConnected ? " · ออนไลน์" : " · ออฟไลน์");
    at("rankName").textContent = reward.name;
    at("rankBadge").style.backgroundPosition = badgePosition(reward.name);
    at("rankStars").innerHTML = rankStars(stage.name,stage.stars);
    at("rankStars").setAttribute("aria-label",stage.stars + " จาก " + stage.maxStars +
      (stage.name === "Poseidon" ? " ดาวรุ้งติดปีก" : " ดาวทอง"));
    at("tourPoints").textContent = num(season.rp);
    at("rankPosition").textContent = (game.onlineRank && place ? "อันดับ #" + num(place) : "ยังไม่มีอันดับ") + " · " +
      (reward.name === "Poseidon" ? next :
        needed ? "อีก " + num(needed) + " RP ถึง " + next : "ครบระดับดาวปัจจุบัน");
    at("ticketStock").textContent = riftOpen(game.rift) ? `รอบเดิม · เหลือ ${game.rift.left}/10 ครั้ง` : `ตั๋ว ${num(game.rankWallet.tickets)} / 3 ใบ`;
    at("skinCount").textContent = num(game.tackle.skins.length) + " ชิ้น";
    for (const b of root.querySelectorAll("[data-tab]")) b.setAttribute("aria-pressed",String(tab === b.dataset.tab));
    const summary = at("tourSummary");
    let cards;
    if (tab === "standings") {
      summary.textContent = rankConnected
        ? "ผู้เล่นจริง · Top 100 · Poseidon " + num(Math.max(POSEIDON_MIN_RP,cutoff+1)) + " RP ขึ้นไป"
        : game.onlineRank ? "ออฟไลน์ · อันดับล่าสุดที่บันทึกไว้" : "ออฟไลน์ · คะแนนเฉพาะเครื่อง";
      cards = board.map(p => {
        const name = p.self ? game.anglerProfile.name || p.name : p.name;
        const avatar = p.self ? game.anglerProfile.avatar : p.avatar;
        return `<article class="standing${p.self ? " self" : ""}"><span class="rank">${p.place || "–"}</span>
          <img src="${esc(portraitSrc(avatar))}" alt="">
          <strong title="${esc(name)}">${p.self && game.rankWallet.pearl ? "✦ " : ""}${esc(name)}</strong><span>${num(p.rp)} RP</span></article>`;
      });
      if (!cards.length) cards.push(`<article class="standing empty-board">${rankConnected
        ? "ยังไม่มีผู้เล่น · จับปลาตัวแรกเพื่อขึ้นอันดับ" : "เชื่อมต่อเซิร์ฟเวอร์เพื่อดูอันดับผู้เล่น"}</article>`);
    } else if (tab === "missions") {
      summary.textContent = "สำเร็จแล้วรับ RP อัตโนมัติ · รวม " + num(missions.reduce((sum,m) => sum + m.rp,0)) + " RP";
      cards = missions.map((m,i) => {
        const n = Math.min(m.target,missionCount(season,m));
        return `<button class="challenge-card" data-mission="${i}"><span class="challenge-top"><span class="tile-icon">${icon(n===m.target ? "check-circle" : "bullseye")}</span><span class="points">+${m.rp} RP</span></span>
          <strong>${m.name}</strong><span class="challenge-progress">${n===m.target ? "รับแล้ว" : "ความคืบหน้า"} <b>${n} / ${m.target}</b></span><progress value="${n}" max="${m.target}" aria-label="${m.name}"></progress></button>`;
      });
    } else if (tab === "rewards") {
      summary.textContent = season.landed ? "รับหนึ่งชุดตามอันดับเมื่อปิดฤดูกาล" : "จับปลาสำเร็จอย่างน้อย 1 ตัวเพื่อรับรางวัลปิดฤดูกาล";
      cards = [...tiers,podium.at(-1)].map(p => {
        const { name } = p;
        return `<button type="button" class="rank-reward rank-choice${name === reward.name ? " current-reward" : ""}" data-rank="${name}" aria-current="${name === reward.name ? "true" : "false"}" aria-expanded="${selectedRank === name}" aria-controls="rankDetails" aria-label="ดูรายละเอียดและรางวัลแรงค์ ${name}">${rankBadge(name)}<strong>${name}</strong>
          ${rewardIcons(p,season.id,name === "Poseidon")}</button>`;
      });
    } else {
      summary.textContent = "ผลปิดฤดูกาลบนเครื่องนี้";
      cards = game.rankWallet.history.map(h => `<article class="rank-reward">${rankBadge(h.rank)}<div><small>${seasonLabel(h.id)} · รับแล้ว · #${num(h.place)}</small><strong>${esc(h.rank)} · ${num(h.rp)} RP</strong>${rewardIcons(historyReward(h),h.id)}</div></article>`);
      if (!cards.length) cards.push('<article class="rank-reward"><div><strong>ฤดูกาลแรกของคุณ</strong><p>ผลอันดับและรางวัลจะบันทึกที่นี่เมื่อปิดฤดูกาล</p></div></article>');
    }
    grid.dataset.list = tab;
    detail.hidden = tab !== "rewards" || !selectedRank;
    screen.classList.toggle("has-rank-detail",!detail.hidden);
    detail.innerHTML = detail.hidden ? "" : rankRewardDetails(selectedRank);
    rail.update(cards,reset);
  }
  function tick() {
    if (!root.isConnected || document.hidden) return;
    const now = rankNow(), left = seasonEnd(currentSeason().id) - now;
    at("tourClock").textContent = countdown(left);
    if (game.onlineRank && left <= 0) {
      if (!settling) {
        settling = true;
        syncRanks(true).finally(() => { setTimeout(() => { settling = false; },10000); });
      }
    } else if (left <= 0 && !settling) {
      settling = true;
      changeSave(() => {}).catch(() => toast("บันทึกผลฤดูกาลไม่สำเร็จ กรุณาลองอีกครั้ง")).finally(() => { settling = false; });
    } else if (tab === "standings" && Math.floor(now/15000) !== lastBoardTick) {
      lastBoardTick = Math.floor(now/15000);
      syncRanks();
    }
  }
  for (const b of root.querySelectorAll("[data-tab]")) b.onclick = () => {
    tab=b.dataset.tab; selectedRank=null; sound("page"); refresh(true);
    if (tab === "standings") syncRanks(true);
  };
  grid.onclick = e => {
    const rank = e.target.closest("[data-rank]");
    if (rank) { sound("page"); showRank(rank.dataset.rank); return; }
    const b = e.target.closest("[data-mission]");
    if (!b) return;
    const m = missions[Number(b.dataset.mission)];
    const completed = missionCount(currentSeason(),m) >= m.target;
    panel("ภารกิจฤดูกาล",`<h3>${m.name}</h3><p>รางวัล +${m.rp} RP · ${Math.min(m.target,missionCount(currentSeason(),m))} / ${m.target}</p><p>${completed ? "รับ RP ของภารกิจนี้แล้ว" : "เมื่อครบเป้าหมายจะรับ RP ให้อัตโนมัติ"}</p><a class="primary-btn wide-btn" href="#game">ไปตกปลา</a>`);
  };
  at("riftDoor").onclick = riftDialog;
  at("skinDesk").onclick = () => skinsDialog();
  document.addEventListener("club-save",() => refresh());
  document.addEventListener("club-ranks",() => refresh());
  document.addEventListener("visibilitychange",tick);
  setInterval(tick,1000);
  refresh(true); tick();
  return { activate() { refresh(); tick(); syncRanks(); } };
}
