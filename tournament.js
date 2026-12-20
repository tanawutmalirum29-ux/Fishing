import { bossLabel, showBoss } from "./js/events.js";
import { titleOf } from "./js/journal.js";
import { currentSeason, rankNow, rankConnected, syncRanks } from "./js/online.js";
import { esc, fishArt, icon, num, rarityLabel } from "./js/art.js";
import { portraitSrc, publicCatch, publicGear, rankPortraits } from "./js/profiles.js";
import { sound } from "./js/audio.js";
import { equipped, gearImage, skinArt, skinHue, skinLuck, skinTheme, skinRod, catalog } from "./js/equipment.js";
import { fishingPool, rarities, speciesByName } from "./js/locations.js";
import { riftOpen, riftWater, riftRates, RIFT_COST } from "./js/rift.js";
import { missions, missionCount, podium, POSEIDON_MIN_RP, publicSeasonStats, rankNames, rankStage, rankStarMilestones, historyReward, seasonEnd, seasonLabel, standing, tiers } from "./js/rank-season.js";
import { changeSave, equipSkin, game, redeemPearl } from "./js/save.js";
import { horizontalList } from "./js/horizontal-list.js";
import { closePanel, initUI, panel, portraitBadge, toast } from "./js/ui.js";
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
    <dl class="detail-list">${Object.entries(riftRates).map(([r,n]) => `<div><dt>${rarityLabel(r)}</dt><dd>${n}%</dd></div>`).join("")}</dl>
    <p>${open ? `รอบปัจจุบันเหลือ ${run.left} ครั้ง · หมดเวลาใน ${countdown(run.expiresAt-Date.now())}` : `ตั๋วสะสม ${tickets} ใบ · ${fits ? "อุปกรณ์พร้อม" : "เปลี่ยนเบ็ดให้รองรับปลาครบทั้ง 5 ระดับ เช่น ไฟเบอร์"}`}</p>
    <div class="dialog-actions"><a class="soft-btn" href="#shop">ร้านอุปกรณ์</a><button class="primary-btn" id="openRift" ${allowed ? "" : "disabled"}>${open ? "กลับเข้ารอบเดิม" : "ใช้ 3 ตั๋วเข้าด่าน"}</button></div>`);
  body.querySelector("#openRift").onclick = async e => {
    e.currentTarget.disabled = true;
    closePanel();
    await enterRift();
  };
}
// The three Poseidon skins are limited to the Top 100. Use their own
// reward tiers even when the base rod has a different rarity.
function skinBadge(tier) {
  return podium.some(p => p.skin === tier)
    ? `<span class="special-skin" title="สกินพิเศษ Poseidon">${rarityLabel(tier,"สกินพิเศษ")}</span>`
    : rarityLabel(tier,"สกิน");
}
function skinCard(skin, selectedRod) {
  const {tier,rodId,key,season} = skin;
  const rod = catalog.rod.find(r => r.id === rodId);
  const selected = rodId === selectedRod;
  const owned = game.tackle.ownedRods.includes(rodId);
  const worn = game.tackle.skinByRod[rodId] === key;
  const action = worn ? icon("check-circle") + " ใส่อยู่" : "ใส่สกิน";
  return `<article class="skin-card ${tier}${selected ? " selected" : ""}">
    <button type="button" class="skin-option" data-skin="${esc(key)}"
      aria-pressed="${worn}" ${selected ? "" : "disabled"}>
      ${skinBadge(tier)}
      <img src="${skinArt(skin)}" style="--hue:${skinHue(season)}deg" alt="">
      <span class="skin-model">${esc(rod.name)} <b>+${skinLuck[tier]}%</b></span>
      ${selected ? `<span class="skin-action">${action}</span>` : ""}
    </button>
    ${selected ? "" : `<button type="button" class="skin-switch" data-select-rod="${rodId}"
      aria-label="เลือกเบ็ด${esc(rod.name)}" ${owned ? "" : "disabled"}>
      ${owned ? (worn ? icon("check-circle") + " ใส่อยู่" : "เลือกเบ็ด") + " " + icon("chevron-right") : icon("lock") + " ยังไม่มีเบ็ด"}</button>`}
  </article>`;
}

// Each season has at most six distinct skins. Keep every action in view,
// even when several seasons have accumulated in the same save.
export function skinsDialog(selectedRod, selectedSeason) {
  const { tackle,rankWallet } = game;
  const rods = catalog.rod.filter(r => tackle.ownedRods.includes(r.id));
  const seasons = [...new Set(tackle.skins.map(s => s.season))].sort((a,b) => b-a);
  const season = selectedSeason ?? seasons[0];
  const index = seasons.indexOf(season);
  const skins = tackle.skins.filter(s => s.season === season).sort((a,b) => skinLuck[a.tier]-skinLuck[b.tier]);
  const fits = id => skins.some(s => s.rodId === id);
  selectedRod ??= fits(tackle.rod) ? tackle.rod : rods.find(r => fits(r.id))?.id || tackle.rod;
  const {rod} = equipped({...tackle,rod:selectedRod});
  const worn = rod.skin;
  const body = panel("ห้องแต่งสกินเบ็ด", `<div class="skin-studio">
    <section class="skin-preview ${rod.rarity}">
      <div class="skin-picker">${rarityLabel(rod.rarity,"เบ็ด")}
        <select id="skinRod" aria-label="เลือกคันเบ็ดที่ต้องการแต่ง">${rods.map(r =>
          `<option value="${r.id}" ${r.id === selectedRod ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select>
      </div>
      <img src="${worn ? skinArt(worn) : gearImage("rod",rod.id)}" style="--hue:${worn ? skinHue(worn.season) : 0}deg" alt="เบ็ด${esc(rod.name)}">
      <div class="skin-equipped"><strong>${worn ? skinTheme(worn.season) : "แบบดั้งเดิม"}</strong>
        <button type="button" id="removeSkin" ${worn ? "" : "disabled"}>ถอดสกิน</button>
      </div>
    </section>
    ${skins.length ? `<div class="skin-collection">
      ${seasons.length > 1 ? `<button data-season-step="-1" aria-label="ฤดูกาลใหม่กว่า" ${index ? "" : "disabled"}>${icon("chevron-left")}</button>` : ""}
      <strong>${skinTheme(season)}</strong><span>${seasonLabel(season)}</span>
      ${seasons.length > 1 ? `<button data-season-step="1" aria-label="ฤดูกาลเก่ากว่า" ${index < seasons.length-1 ? "" : "disabled"}>${icon("chevron-right")}</button>` : ""}
      <small>${icon("stars")} โบนัสโชค</small>
    </div>
    <div class="skin-grid" data-count="${skins.length}">${skins.map(s => skinCard(s,selectedRod)).join("")}</div>`
    : `<div class="skin-empty"><img src="./assets/season/rod-rare.webp" alt="">
       <p>จบฤดูกาลที่ Diamond ขึ้นไปเพื่อรับสกินชิ้นแรก</p></div>`}
    <footer class="skin-wallet"><span>เศษสกิน <b>${num(rankWallet.shards)}</b> ชิ้น</span>
      <button type="button" id="pearl" ${rankWallet.pearl || rankWallet.shards < 3 ? "disabled" : ""}>${rankWallet.pearl ? icon("check-circle") + " ติดตรามุกแล้ว" : "แลกตรามุก · 3 ชิ้น"}</button>
    </footer>
  </div>`);
  body.querySelector("#skinRod").onchange = e => skinsDialog(e.target.value,season);
  const view = body.querySelector(".skin-studio");
  body.onclick = async e => {
    const item = e.target.closest("button");
    if (!item || item.disabled || view.inert) return;
    if (item.dataset.selectRod) return skinsDialog(item.dataset.selectRod,season);
    if (item.dataset.seasonStep) return skinsDialog(selectedRod,seasons[index + Number(item.dataset.seasonStep)]);
    if (!item.matches("[data-skin],#removeSkin,#pearl")) return;
    view.inert = true;
    try {
      const applied = item.id === "pearl" ? await redeemPearl() : await equipSkin(selectedRod,item.dataset.skin || null);
      if (!applied) toast("สกินนี้ไม่ใช่ของเบ็ดที่เลือก หรือรายการเปลี่ยนไปแล้ว");
      else if (item.id === "pearl") toast("ติดตรามุกข้างชื่อในอันดับแล้ว");
      else toast(item.dataset.skin ? "ติดตั้งสกินประจำรุ่นแล้ว" : "ถอดสกินเบ็ดแล้ว");
    } catch {
      toast("บันทึกการเปลี่ยนแปลงไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      if (view.isConnected && body.closest("dialog").open) skinsDialog(selectedRod,season);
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
  return `<article id="rankDetails"><div class="rank-detail-crest">
      ${rankBadge(name)}
      <div><strong>${name}</strong><p class="rank-note">${requirement}</p>
      ${current ? `<p class="rank-detail-own">แรงก์ของคุณ · ${stage.stars}/${stage.maxStars} ${isPoseidon ? "ดาวรุ้ง" : "ดาวทอง"}</p>` : ""}</div>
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
        ${p.skin ? `<small>${skinBadge(p.skin)} เฉพาะเบ็ด${esc(catalog.rod.find(rod => rod.id === skinRod[p.skin]).name)}</small>` : ""}</div>`).join("")}</div></div>
    <div class="rank-portraits"><strong>รูปโปรไฟล์ที่ปลดล็อก</strong>${rankPortraits(name).map(item =>
      `<img src="${portraitSrc(item.id)}" alt="${item.name}" title="${item.name} · ${item.rank}">`).join("")}</div>
    <p class="rank-detail-footnote">รับรางวัลหนึ่งชุดตามอันดับเมื่อปิดฤดูกาล · ต้องจับปลาสำเร็จอย่างน้อย 1 ตัว</p></article>`;
}
function anglerHighlights(player) {
  const current = player.self ? equipped(game.tackle).rod : null;
  const gear = current ? publicGear(current.id,current.skin) : publicGear(player.stats.rod,player.stats.skin);
  const rod = catalog.rod.find(item => item.id === gear?.rod);
  const skin = gear?.skin;
  const fish = publicCatch(player.self ? game.heaviestFish.value : player.stats.heaviest);
  const species = speciesByName.get(fish?.name);
  const empty = '<small class="angler-empty">ยังไม่มีข้อมูล</small>';
  return `<div class="angler-highlights">
    <section class="angler-record ${species?.rarity || ""}">
      <h4>ตัวที่หนักที่สุด</h4>
      ${fish ? `${fishArt(fish,true,player.self ? null : game.museum)}<strong>${esc(fish.name)}</strong>
        <b>${num(fish.weight)} กก.</b>${rarityLabel(species.rarity)}
        ${fish.status !== "ธรรมดา" ? `<small>สถานะ${esc(fish.status)}</small>` : ""}` : empty}
    </section>
    <section class="angler-rod ${rod?.rarity || ""}">
      <h4>เบ็ดที่ใช้</h4>
      ${rod ? `<img src="${skin ? skinArt(skin) : gearImage("rod",rod.id)}" alt="${skin ? "สกิน" + skinTheme(skin.season) : esc(rod.name)}"
        ${skin ? `style="--tint:hue-rotate(${skinHue(skin.season)}deg)"` : ""}>
        <strong>${esc(rod.name)}</strong>${rarityLabel(rod.rarity,"เบ็ด")}
        ${skin ? `<div class="angler-skin">${skinBadge(skin.tier)}<small>${skinTheme(skin.season)}</small></div>` : ""}` : empty}
    </section>
  </div>`;
}
function playerDialog(player,season) {
  const { name,rp,place,self } = player;
  const stage = rankStage(rp,place || (self ? 1 : 0));
  const stats = self ? publicSeasonStats(season) : player.stats;
  const title = place ? "อันดับ #" + num(place) : "คะแนนเฉพาะเครื่อง";
  panel(title,`<article class="angler-view" aria-label="โปรไฟล์นักตกปลา">
    <header>
      <div class="angler-portrait">${portraitBadge(player)}${rankBadge(stage.name)}</div>
      <h3>${esc(name)}</h3>
      ${titleOf(player.title) ? `<small class="angler-title">${esc(titleOf(player.title))}</small>` : ""}
      <div class="angler-stage"><strong>${stage.name}</strong>${rankStars(stage.name,stage.stars)}<b>${num(rp)} RP</b></div>
    </header>
    <div class="angler-season"><strong>สถิติฤดูกาล</strong><span>${seasonLabel(season.id)}</span></div>
    ${stats ? `<div class="angler-totals">
      <span>จับได้ <b>${num(stats.landed)} ตัว</b></span>
      <span>ภารกิจที่สำเร็จ <b>${num(stats.completed)} / ${missions.length}</b></span>
    </div>
    <progress max="${missions.length}" value="${num(stats.completed)}" aria-label="ภารกิจที่สำเร็จ"></progress>
    ${anglerHighlights(player)}`
      : '<p class="rank-note">ยังไม่มีสถิติการจับปลาในข้อมูลที่บันทึกไว้</p>'}
    </article>`);
}

export function initTournament(root = document) {
  initUI();
  const at = id => root.querySelector("#" + id);
  const grid = at("tourGrid");
  let tab = "standings", lastBoardTick = -1, settling = false;
  let players = [];
  // Leave focused rows in place when the periodic sync has no visual changes.
  let lastMarkup;
  const rail = horizontalList(grid, items => {
    const markup = items.join("");
    if (markup !== lastMarkup) grid.innerHTML = markup;
    lastMarkup = markup;
  }, {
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
    at("bossLabel").textContent = bossLabel();
    at("skinCount").textContent = num(game.tackle.skins.length) + " ชิ้น";
    for (const b of root.querySelectorAll("[data-tab]")) b.setAttribute("aria-pressed",String(tab === b.dataset.tab));
    const summary = at("tourSummary");
    let cards;
    if (tab === "standings") {
      summary.textContent = rankConnected
        ? "ผู้เล่นจริง · Top 100 · Poseidon " + num(Math.max(POSEIDON_MIN_RP,cutoff+1)) + " RP ขึ้นไป"
        : game.onlineRank ? "ออฟไลน์ · อันดับล่าสุดที่บันทึกไว้" : "ออฟไลน์ · คะแนนเฉพาะเครื่อง";
      if (board.length) summary.textContent += " · แตะชื่อเพื่อดูสถิติ";
      players = board.map(p => p.self ? { ...p, name:game.anglerProfile.name || p.name,
        avatar:game.anglerProfile.avatar, frame:game.anglerProfile.frame, title:game.journal.title, aura:game.journal.aura } : p);
      cards = players.map(({self,place,name,rp},index) =>
        `<button type="button" class="standing${self ? " self" : ""}" data-player="${index}" aria-haspopup="dialog"
          aria-label="ดูสถิติของ ${esc(name)}${place ? " อันดับ " + num(place) : ""} · ${num(rp)} RP">
          <span class="rank" data-place="${num(place)}">${place ? num(place) : "–"}</span>${portraitBadge(players[index])}
          <strong title="${esc(name)}">${self && game.rankWallet.pearl ? "✦ " : ""}${esc(name)}</strong>
          <span>${num(rp)} RP ${icon("chevron-right")}</span></button>`);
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
        return `<button type="button" class="rank-reward rank-choice${name === reward.name ? " current-reward" : ""}" data-rank="${name}" aria-current="${name === reward.name ? "true" : "false"}" aria-haspopup="dialog" aria-label="ดูรายละเอียดและรางวัลแรงค์ ${name}">${rankBadge(name)}<strong>${name}</strong>
          ${rewardIcons(p,season.id,name === "Poseidon")}</button>`;
      });
    } else {
      summary.textContent = "ผลปิดฤดูกาลบนเครื่องนี้";
      cards = game.rankWallet.history.map(h => `<article class="rank-reward">${rankBadge(h.rank)}<div><small>${seasonLabel(h.id)} · รับแล้ว · #${num(h.place)}</small><strong>${esc(h.rank)} · ${num(h.rp)} RP</strong>${rewardIcons(historyReward(h),h.id)}</div></article>`);
      if (!cards.length) cards.push('<article class="rank-reward"><div><strong>ฤดูกาลแรกของคุณ</strong><p>ผลอันดับและรางวัลจะบันทึกที่นี่เมื่อปิดฤดูกาล</p></div></article>');
    }
    grid.dataset.list = tab;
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
    tab=b.dataset.tab; sound("page"); refresh(true);
    if (tab === "standings") syncRanks(true);
  };
  grid.onclick = e => {
    const player = e.target.closest("[data-player]");
    if (player) {
      sound("inspect");
      playerDialog(players[Number(player.dataset.player)],currentSeason());
      return;
    }
    const rank = e.target.closest("[data-rank]");
    if (rank) { sound("page"); panel("รางวัลแรงค์",rankRewardDetails(rank.dataset.rank)); return; }
    const b = e.target.closest("[data-mission]");
    if (!b) return;
    const m = missions[Number(b.dataset.mission)];
    const completed = missionCount(currentSeason(),m) >= m.target;
    panel("ภารกิจฤดูกาล",`<h3>${m.name}</h3><p>รางวัล +${m.rp} RP · ${Math.min(m.target,missionCount(currentSeason(),m))} / ${m.target}</p><p>${completed ? "รับ RP ของภารกิจนี้แล้ว" : "เมื่อครบเป้าหมายจะรับ RP ให้อัตโนมัติ"}</p><a class="primary-btn wide-btn" href="#game">ไปตกปลา</a>`);
  };
  at("bossDoor").onclick = showBoss;
  at("riftDoor").onclick = riftDialog;
  at("skinDesk").onclick = () => skinsDialog();
  document.addEventListener("club-save",() => refresh());
  document.addEventListener("club-ranks",() => refresh());
  document.addEventListener("visibilitychange",tick);
  setInterval(tick,1000);
  refresh(true); tick();
  return { activate() { refresh(); tick(); syncRanks(); } };
}
