import { playChallenge } from "./challenge-ui.js";
import { POTION_MINUTES } from "./items.js";
import { deadPricePercent, fishStatuses } from "./fish-rules.js";
import { sound } from "./audio.js";
import { esc, fishArt, rarityLabel, statusBanner, icon, num } from "./art.js";
import { buffSchedule, locationList, rarities, sceneUrl, speciesByName } from "./locations.js";
import { hasCaught, waters } from "./journal.js";
import { questFishName } from "./quest/questData.js";
import { quests, reroll, rerollRemaining } from "./progression.js";
import { game } from "./save.js";
import { closePanel, horizontalPanel, panel } from "./ui.js";

const $ = id => document.getElementById(id);
export function showHelp() {
  const sample = game.recentCatches[0] || game.inventory[0] || {name:"ปลานิล"};
  panel("วิธีตกปลา", `<button class="primary-btn wide-btn" id="practice">ฝึกเย่อปลาฟรี · ไม่ใช้เหยื่อ</button><ol class="how-to">
    <li><b>เลือกจุดตกปลา</b><p>แตะ “เปลี่ยนจุด” เพื่อเลือกแหล่งน้ำ แต่ละแห่งมีปลาให้ค้นพบต่างกัน</p></li>
    <li><b>เหวี่ยงเบ็ดแล้วรอทุ่นจม</b><p>กดปุ่มเหวี่ยงเบ็ดหรือ Space ใช้เหยื่อกินตามคันเบ็ด (ทั่วไป 1 ชิ้น สายฟาร์ม 2–5 ชิ้น) ปลาหลุดแล้วลองตัวเดิมได้ด้วยเหยื่อ 5 ชิ้น</p></li>
    <li><b>คุมแรงตึงให้จับได้ 100%</b><p>ขณะเหวี่ยงเบ็ดและรอปลา เปิดเมนูหรือเปลี่ยนหน้าได้ เมื่อปลากินเบ็ด เกมจะกลับมาที่ท่าตกปลาและล็อกเมนูจนจบรอบ กดค้างตรงไหนก็ได้บนจอเกมหรือ Space เพื่อดึง ปล่อยเพื่อผ่อนสาย ดูคำสั่งจังหวะที่ด้านบนเกจ ปลาจะว่ายหนีได้บ้าง ดึงแถวปลายขวาของแถบเขียวจะเร็วที่สุด อย่าค้างในสีแดง ขวาสุดสายขาด ซ้ายสุดสายหย่อนจนปลาหลุด</p></li>
    <li><b>ดูเลือดปลาที่ทุ่น</b><p>แถบเขียวจะหดตอนปลาสู้และขยายคืนตอนพัก ทุกครั้งที่ดึงปลาจะเสียเลือด ยิ่งดึงเลยสีเขียว ฝืนตอนปลาพุ่ง หรือใช้คันเบ็ดใกล้พิกัดน้ำหนัก ยิ่งเสียเลือดเร็ว เย่อตัวเดิมเลือดจะไม่ฟื้น ถ้าเหลือ 0 HP ปลาจะตาย แถบแรงตึงจะหยุด กดค้างดึงขึ้นฝั่งได้เลย ปล่อยแล้วดึงต่อได้โดยปลาไม่หลุด ขายได้ ${deadPricePercent}% ของราคาปกติ</p></li>
    <li><b>อ่านอาการปลา</b><p>สายพุ่งกระชากต้องรีบผ่อน สายพละกำลังให้รอช่วงอ่อนแรง สายเจ้าเล่ห์จะแกล้งนิ่งก่อนพุ่ง ส่วนบอสจะสลับท่าและดิ้นแรงขึ้นเมื่อใกล้ฝั่ง ดูสายของปลาแต่ละชนิดได้ในคู่มือปลา</p></li>
    <li><b>Perfect Counter</b><p>เมื่อคันเบ็ดสั่นและขึ้นคำว่า “ปล่อย!” ให้ปล่อยปุ่ม รอจนปลาหยุดพุ่งแล้วกดดึงทันทีเพื่อรับโบนัสความคืบหน้า และ XP จากปลาตัวนั้น +5% ต่อครั้ง (สูงสุด +30% เมื่อจับได้)</p></li>
    <li><b>เลือกคันเบ็ดให้เหมาะกับปลา</b><p>พลังช่วยดึงเร็วขึ้น ความยืดหยุ่นช่วยซับแรงกระชากและลดการเสียเลือด ความทนช่วยยืดเวลาก่อนสายขาด และรอกช่วยคุมแรงดึงกับผ่อนสาย ดูค่าที่หน้า “ลองจัดชุด” ซื้อของแต่งได้ที่ร้าน ใช้ได้ทุกคันทีละ 1 ชิ้น เลือกสายถนอมปลาเพื่อลดการเสียเลือด ไกด์นำสายเพื่อขยายแถบเขียว หรือรอกกำลังเพื่อดึงเร็วขึ้น</p></li>
    <li><b>สถานะปลา</b><p>ตัวคูณน้ำหนักจากน้ำหนักธรรมดา สถานะสุ่มแยกจากระดับความหายาก</p>
      <div class="status-guide">${fishStatuses.map(([name,factor]) => `<div>
        <span class="status-sample">${fishArt({...sample,status:name},true)}</span>
        ${statusBanner(name)}<span>×${factor}</span></div>`).join("")}</div></li>
    <li><b>ค้นพบปลาใหม่</b><p>เงาดำคือปลาที่ยังไม่เคยจับ แตะดูรางวัลครั้งแรกได้ในคู่มือ เมื่อจับสำเร็จจะเห็นภาพสีพร้อมป้าย NEW และได้รับเงินตามความหายากทันที ชนิดละหนึ่งครั้ง แม้เปิดขายอัตโนมัติ</p></li>
    <li><b>ตามหาปลาและฉายา</b><p>เปอร์เซ็นต์ในคู่มือคือโอกาสเจอก่อนเย่อด้วยชุดที่สวมอยู่ ✓ คือเคยจับแล้ว ★ คือหมุดที่ติดตาม แตะรูปเพื่อเทียบคันเบ็ดและปักหมุด เลือก “วางแผนล่า” เพื่อเทียบชุดที่มี ชุดโอกาสสูงสุด และชุดประหยัดเหยื่อ แตะจำนวนชนิดที่ท่าหรือพิพิธภัณฑ์เพื่อเลือกฉายาเมื่อสะสมครบ</p></li>
    <li><b>เกาะฉัน</b><p>แตะปุ่มรูปต้นไม้เพื่ออัปเกรดบ้าน ท่าเรือ และสวน จัดตู้ปลาจากพิพิธภัณฑ์ เช็กอินทุกวัน และรับรางวัลสะสม เปิดแชร์ในหน้าเพื่อนเพื่อเยี่ยมเกาะกันและแข่งคะแนนฤดูกาล</p></li>
    <li><b>อากาศและคู่หู</b><p>แตะสภาพอากาศในฉากเพื่อดูพยากรณ์และเลือกคู่หู กลางวันเริ่ม 06:00 น. กลางคืนเริ่ม 18:00 น. ตามเวลาไทย</p></li>
    <li><b>World Boss</b><p>เปิดหน้าแข่งขันเพื่อดูบอสประจำชั่วโมง ทุกคนที่จับปลาสำเร็จออนไลน์ในแหล่งน้ำปกติช่วยลด HP บอสได้ เมื่อชนะให้เปิดหน้าบอสเพื่อเลือกใช้ของตกแต่ง</p></li>
    <li><b>เก็บปลาหรือขาย</b><p>ปลาที่จับได้จะเข้าคลังและบันทึกในพิพิธภัณฑ์ นำเงินจากการขายปลาไปซื้อคันเบ็ด เหยื่อล่อ หรือเหยื่อกินในร้านค้า</p></li>
    <li><b>น้ำยาบูสต์และกระเป๋า</b><p>ซื้อจากร้านค้าแล้วเปิดกระเป๋ากดใช้ ขวดละ ${POTION_MINUTES} นาทีตามเวลาจริง ใช้ชนิดเดิมเพื่อต่อเวลา หรือใช้ต่างชนิดพร้อมกันได้ เก็บปลาจากภารกิจหกสายน้ำเพื่อรับน้ำยาและเงินเพิ่ม</p></li>
    <li><b>จัดอุปกรณ์และเติมเหยื่อ</b><p>คันเบ็ดกำหนดช่วงน้ำหนัก สายฟาร์มการันตีขั้นต่ำแต่ลดโอกาสปลาระดับสูง เหยื่อล่อให้โบนัส ทั้งสองชิ้นใช้ซ้ำได้ เหยื่อกินฟื้น 1 ชิ้นทุก 5 นาทีในเลเวล 1 ลดลงตามเลเวล (เร็วสุด 1 นาที 30 วินาทีตั้งแต่เลเวล 30) เมื่อมีต่ำกว่าเพดานตามเลเวล เหยื่อที่ซื้อเก็บเกินเพดานได้</p></li>
  </ol><button class="primary-btn wide-btn" id="gotIt">พร้อมแล้ว</button>`);
  $("practice").onclick = () => playChallenge("practice",0,showHelp);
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
// The four rows of quest-icons.webp show general goals, materials and
// rarity emblems. Only a named target should show a particular species.
const questIcons = [
  "count", "weight", "multi", "ธรรมดา",
  "ทอง", "มรกต", "เพชร", "คริสตัล",
  "สายรุ้ง", "common", "rare", "epic",
  "legendary", "mythical", "secret", "cosmic"
];
function questSymbol(key) {
  const index = Math.max(0,questIcons.indexOf(key));
  // The bottom two rows sit slightly above the nominal sprite grid.
  const row = [0, 100/3, 64.8, 98.2][Math.floor(index/4)];
  return `<span aria-hidden="true" class="quest-symbol" data-symbol="${questIcons[index]}"
    style="background-position:${index%4*100/3}% ${row}%"></span>`;
}

function questCard(q,current) {
  const target = Math.max(1,Number(q.target) || 1);
  const done = Math.min(target,Number(q.progress) || 0);
  const title = esc(q.description || q.desc);
  const species = speciesByName.get(questFishName(q));
  // Started quests from early saves may carry multiple conditions.
  const field = key => q[key] ?? q.conditions?.find(c => c.field === key && c.op === "=")?.value;
  const location = species?.location || field("location");
  const water = waters.find(w => w.id === location);
  const here = water && water.id === current;
  const tier = field("rarity");
  const rarity = Object.hasOwn(rarities,tier) ? tier : null;
  const requestedStatus = field("status");
  const status = fishStatuses.find(([label]) => label === requestedStatus)?.[0];
  const tone = species?.rarity || rarity || "general";
  let scope = water ? esc(water.name) : "ทุกแหล่งน้ำ";
  let art, action = "";
  if (species) {
    art = fishArt({...species,status},true,game.museum);
    if (!hasCaught(game.museum,species.name)) art += '<b class="quest-unknown" aria-hidden="true">?</b>';
    action = `<button type="button" class="quest-link" data-guide-fish="${esc(species.name)}"
      aria-label="เปิดคู่มือ ${esc(species.name)}">ดูปลา ${icon("chevron-right")}</button>`;
  } else if (q.type === "catchLocation" && water) {
    art = `<img class="quest-scene" src="${sceneUrl(water.id)}" alt="">`;
    scope = "ปลาชนิดใดก็ได้";
    if (!here && locationList.includes(water)) {
      action = `<button type="button" class="quest-link" data-visit-water="${water.id}"
        aria-label="ไปตกที่${esc(water.name)}">ไปตก ${icon("chevron-right")}</button>`;
    }
  } else {
    const other = q.type === "multi" ? "multi" : (q.type === "catchWeight" || q.sumWeight) ? "weight" : "count";
    art = questSymbol(status || rarity || other);
  }
  let heading = title;
  if (q.type === "catchStatus" && status) heading = title.replace(status,statusBanner(status));
  if (q.type === "catchRarity" && rarity) heading = title.replace(rarities[rarity],rarityLabel(rarity));
  return `<article class="quest-item ${tone}" data-goal="${esc(q.type)}">
    <div class="quest-art">${art}</div>
    <div class="quest-goal">
      <span>${icon(water ? "geo-alt" : "water")} ${scope}
        ${here ? '<b class="quest-here">อยู่ที่นี่</b>' : ""}</span>
      <h3 aria-label="${title}">${heading}</h3>
      <div class="quest-rewards">
        <span title="เงิน"><img src="./assets/ui/coin.png" alt="เงิน">${num(q.rewardMoney)}</span>
        <span title="ค่าประสบการณ์ (XP)"><img src="./assets/ui/experience.svg" alt="ค่าประสบการณ์">${num(q.rewardXP)}</span>
        ${action}
      </div>
    </div>
    <div class="quest-meta"><progress value="${done}" max="${target}" aria-label="${title}"></progress>
      <small>${num(done)} / ${num(target)}${q.sumWeight ? " กก." : ""}</small></div>
  </article>`;
}

export function showQuests(actions,scrollTop = 0) {
  sound("quest");
  const body = panel("ภารกิจของฉัน",`<div class="quest-toolbar">
    <span>${icon("check-circle")} รับรางวัลอัตโนมัติเมื่อทำสำเร็จ</span>
    <button type="button" class="soft-btn" id="rerollBtn">${icon("arrow-repeat")}<span>สุ่มภารกิจใหม่</span></button>
    </div><div class="quest-grid" role="region" aria-label="รายการภารกิจ" tabindex="0"></div>`,{wide:true});
  const list = body.querySelector(".quest-grid");
  const refresh = (top = 0) => {
    list.innerHTML = quests().map(q => questCard(q,actions.current)).join("");
    list.scrollTop = top;
    updateTimers();
  };
  refresh(scrollTop);
  list.onclick = e => {
    const button = e.target.closest(".quest-link");
    if (!button) return;
    const {guideFish,visitWater} = button.dataset;
    if (guideFish) {
      const top = list.scrollTop;
      actions.guide(guideFish,() => showQuests(actions,top));
    } else if (visitWater) {
      closePanel();
      actions.travel(visitWater);
    }
  };
  $("rerollBtn").onclick = async () => {
    if (await reroll() && list.isConnected) { refresh(); sound("page"); }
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
    writeText(rerollButton.querySelector("span"),ms ? "สุ่มใหม่ใน " + countdown(ms) : "สุ่มภารกิจใหม่");
  }
}
