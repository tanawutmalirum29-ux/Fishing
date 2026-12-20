import { icon, num } from "./art.js";
import { rankConnected, rankNow, syncRanks } from "./online.js";
import { game, changeSave } from "./save.js";
import { panel, toast } from "./ui.js";
import { wearTitle } from "./guide.js";
import { BOSS_HP, bossAwards, bossRound, companionChance, companionIds, skies, weatherAt, WEATHER_MS } from "./waters.js";

const $ = id => document.getElementById(id);
const sprite = id => "./assets/waters/"+id+".svg";
const clock = time => new Date(time).toLocaleTimeString("th-TH",{timeZone:"Asia/Bangkok",hour:"2-digit",minute:"2-digit"});
const glyphs = {rain:"☂",mist:"≋",storm:"ϟ",moon:"●",clear:"☀"};
let weatherKey = "";

export function renderWeather(inRift) {
  const sky = weatherAt(rankNow());
  const buddy = game.journal.buddy;
  const key = [inRift,sky.end,buddy].join("/");
  if (weatherKey === key) return;
  weatherKey = key;
  const button = $("weatherButton");
  button.hidden = inRift;
  const scene = $("scene");
  scene.dataset.weather = inRift ? "" : sky.id;
  scene.dataset.night = String(!inRift && sky.night);
  button.textContent = glyphs[sky.id] + " " + sky.label;
  button.setAttribute("aria-label",sky.label+" · พยากรณ์และปลาคู่หู");
  $("companion").hidden = inRift || !buddy;
  if (buddy) $("companion").src = sprite(buddy);
  if ($("weatherAlbum") && $("clubDialog").open) showWeather();
}
export function showWeather() {
  const sky = weatherAt(rankNow());
  const body = panel("พยากรณ์และปลาคู่หู",`<section id="weatherAlbum">
    <div class="forecast">${[sky,weatherAt(sky.end),weatherAt(sky.end+WEATHER_MS),weatherAt(sky.end+2*WEATHER_MS)].map((s,i) =>
      `<div><small>${i ? clock(s.end-WEATHER_MS) : "ขณะนี้"}</small><b>${glyphs[s.id]}</b>${s.label}</div>`).join("")}</div>
    <p>${sky.night ? "กลางคืน" : "กลางวัน"} · เปลี่ยนเวลา ${clock(sky.end)} น. ตามเวลาไทย</p>
    <p>เมื่อตกปลาสำเร็จมีโอกาส ${companionChance*100}% ที่ปลาคู่หูจะว่ายตามมา ขึ้นกับอากาศตอนเหวี่ยงครั้งแรก ยกเว้นช่วงฟ้าใสและห้วงสมุทรต้องห้าม</p>
    <div class="buddy-list">${companionIds.map(id => {
      const count = game.journal.companions[id];
      const active = game.journal.buddy === id;
      return `<button type="button" data-buddy="${id}" aria-pressed="${active}" ${count ? "" : "disabled"}>
        <img src="${sprite(id)}" alt=""><strong>${skies[id].fish}</strong>
        <small>${skies[id].label} · ${num(count)} ตัว</small>
        <span>${active ? "✓ ว่ายด้วยกัน" : count ? "เลือกคู่หู" : id === sky.id ? "พบได้ตอนนี้" : "ยังไม่พบ"}</span></button>`;
    }).join("")}</div>
    <p>เลือกปลาที่พบแล้วให้ว่ายที่ท่าตกปลา แตะซ้ำเพื่อพักคู่หู</p></section>`);
  body.onclick = async e => {
    const b = e.target.closest("[data-buddy]");
    if (!b) return;
    const id = b.dataset.buddy;
    b.disabled = true;
    try {
      await changeSave(({journal}) => {
        if (journal.companions[id]) journal.buddy = journal.buddy === id ? "" : id;
      });
    } catch { toast("บันทึกคู่หูไม่สำเร็จ"); }
    finally { b.disabled = false; }
  };
}

function activeBoss() {
  const boss = game.onlineRank?.boss;
  return rankConnected && boss?.round === bossRound(rankNow()) ? boss : null;
}
export function bossLabel() {
  const boss = activeBoss();
  return !boss ? "ออฟไลน์" : boss.hp ? boss.hp+" HP" : "ชนะแล้ว";
}
function refreshBoss() {
  if (!$("bossPanel") || !$("clubDialog").open) return;
  const boss = activeBoss();
  $("bossHealth").hidden = !boss;
  $("bossHealth").value = boss?.hp || 0;
  const left = boss ? Math.max(0,Math.ceil((boss.end-rankNow())/1000)) : 0;
  const time = [Math.floor(left/60),left%60].map(n=>String(n).padStart(2,"0")).join(":");
  $("bossStatus").textContent = !boss ? "เชื่อมต่อเซิร์ฟเวอร์อันดับเพื่อร่วมสู้บอส" :
    (boss.hp ? boss.hp+" / "+BOSS_HP+" HP · เหลือ " : "ปราบสำเร็จ · รอบใหม่ใน ") + time;
  $("bossStats").textContent = (boss ? "ร่วมสู้ "+num(boss.players)+" คน · คุณทำ "+num(boss.mine)+" ดาเมจ · " : "") +
    "สถิติรอบชนะ "+num(game.journal.best);
  for (const award of bossAwards) {
    const b = $("bossPanel").querySelector('[data-award="'+award.key+'"]');
    const active = award.key === "boss" ? game.journal.title === "boss" : game.journal[award.key];
    b.disabled = game.journal.best < award.goal;
    b.setAttribute("aria-pressed",String(active));
    b.querySelector("b").textContent = b.disabled ? award.goal+" ดาเมจ" : active ? "✓ ใช้อยู่" : "ใช้เลย";
  }
}
export function showBoss() {
  const body = panel("World Boss · อสูรคลื่น",`<section id="bossPanel">
    <img src="./assets/waters/leviathan.svg" alt="อสูรคลื่นโผล่ขึ้นจากทะเล">
    <strong id="bossStatus"></strong><progress max="${BOSS_HP}" value="0" id="bossHealth" aria-label="พลังชีวิตบอส"></progress>
    <p id="bossStats"></p>
    <p>ทุกต้นชั่วโมง ร่วมกันลด HP ด้วยการจับปลาที่เซิร์ฟเวอร์ยืนยันภายในรอบเดียวกัน ได้ 10–40 ดาเมจตามระดับปลา ไม่รวมห้วงสมุทรต้องห้าม</p>
    <h3>ชนะแล้วปลดล็อกถาวร</h3>
    ${bossAwards.map(a=>`<button type="button" data-award="${a.key}"><span>${a.name}</span><b></b></button>`).join("")}
    <small>ของตกแต่งไม่มีผลต่อค่าสถานะหรือคะแนนอันดับ</small>
    <div class="dialog-actions"><button class="soft-btn" id="checkBoss">${icon("arrow-repeat")} อัปเดต</button>
    <a class="primary-btn" href="#game">ไปตกปลา ${icon("arrow-right")}</a></div></section>`);
  body.querySelector("#checkBoss").onclick = async e => {
    const button = e.currentTarget;
    button.disabled = true;
    await syncRanks(true);
    button.disabled = false;
    refreshBoss();
  };
  body.onclick = async e => {
    const b = e.target.closest("[data-award]");
    if (!b) return;
    const award = bossAwards.find(a => a.key === b.dataset.award);
    if (award.key === "boss") await wearTitle(b,"boss");
    else {
      try {
        await changeSave(({journal}) => {
          if (journal.best >= award.goal) journal[award.key] = !journal[award.key];
        });
        document.dispatchEvent(new Event("club-identity"));
      } catch { toast("บันทึกของตกแต่งไม่สำเร็จ"); }
    }
    refreshBoss();
  };
  refreshBoss();
  syncRanks(true);
}
let lastPoll = 0;
document.addEventListener("club-clock",() => {
  if (!$("bossPanel") || !$("clubDialog").open || document.hidden) return;
  refreshBoss();
  if (Date.now()-lastPoll >= 12000) {
    lastPoll = Date.now();
    syncRanks();
  }
});
document.addEventListener("club-save",refreshBoss);
document.addEventListener("club-ranks",refreshBoss);
