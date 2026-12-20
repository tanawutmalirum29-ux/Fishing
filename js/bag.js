import { coin, esc, fishArt, icon, newRibbon, num } from "./art.js";
import { hasCaught, isNewCatch } from "./journal.js";
import { sound } from "./audio.js";
import { portraitSrc, portraits } from "./profiles.js";
import { gearImage } from "./equipment.js";
import { expeditionFish } from "./fish-data.js";
import { POTION_MINUTES, timeLeft, activeBoosts, discoveries, expeditionRewards, potions } from "./items.js";
import { waterById } from "./locations.js";
import { claimExpeditionReward, game, usePotion } from "./save.js";
import { closePanel, panel, showFish, toast } from "./ui.js";
import { visitWater } from "../game.js";
import { skinsDialog } from "../tournament.js";

const bottle = id => `<img src="${gearImage("boost", id)}" alt="">`;
function potionCard({id, name, effect}, now) {
  const count = game.bag.items[id] || 0;
  const end = game.bag.expiresAt[id];
  const active = end > now;
  const action = active ? `ต่อเวลา ${POTION_MINUTES} นาที` : "ใช้ 1 ขวด";
  return `<article class="bag-card" data-potion="${id}" data-active="${active}">
    <div class="potion-art">${bottle(id)}
      <span class="potion-stock" aria-label="มี ${num(count)} ขวด">×${num(count)}</span>
    </div>
    <div class="potion-info"><h3>${name}</h3><p>${effect}</p>
      <span class="potion-left">${active ? `${icon("lightning-charge")} เหลือ <time>${timeLeft(end, now)}</time>` : `ขวดละ ${POTION_MINUTES} นาที`}</span>
    </div>
    ${count
      ? `<button class="use-potion" type="button" data-use="${id}" aria-label="ใช้${name} 1 ขวด">${action}</button>`
      : `<a class="buy-potion" href="#shop/boost" aria-label="ไปซื้อ${name}">${icon("shop")} ไปซื้อ</a>`}
  </article>`;
}

function targetCard(fish) {
  const found = hasCaught(game.museum,fish.name);
  return `<button class="target ${fish.rarity}" type="button" data-target="${fish.questIndex}"
    aria-label="${esc(fish.name)} · ${found ? "จับแล้ว" : "ยังไม่พบ"}" aria-haspopup="dialog">
    ${fishArt(fish, true, game.museum)}<span>${waterById(fish.location).name}</span>${found ? icon("check-circle") : ""}
    ${isNewCatch(game,fish) ? newRibbon : ""}
  </button>`;
}

function rewardRow({goal, items, money}, progress) {
  const taken = game.bag.claimed.includes(goal);
  const ready = !taken && progress >= goal;
  const avatar = portraits.find(p => p.expeditionGoal === goal);
  const portrait = avatar ? `<img class="prize-portrait" src="${portraitSrc(avatar.id)}" alt="รูปโปรไฟล์${avatar.name}" title="รูปโปรไฟล์${avatar.name}">` : "";
  const prize = money ? `${coin} ${num(money)} G` : Object.entries(items).map(([id,n]) =>
    `<span title="${potions.find(p => p.id === id).name}">${bottle(id)} ×${n}</span>`).join("");
  return `<div class="expedition-reward">
    <span>${goal} ชนิด</span><strong>${prize}${portrait}</strong>
    <button type="button" data-reward="${goal}" ${ready ? "" : "disabled"}>
      ${taken ? "รับแล้ว" : ready ? "รับรางวัล" : icon("lock") + " " + progress + "/" + goal}
    </button></div>`;
}

function showHelp() {
  panel("วิธีใช้น้ำยาบูสต์", `<p>ซื้อที่ร้านน้ำยาแล้วกดใช้ในกระเป๋า น้ำยาแต่ละขวดออกฤทธิ์ ${POTION_MINUTES} นาทีตามเวลาจริง แม้ปิดเกม
    ใช้ซ้ำเพื่อต่อเวลาได้โดยความแรงเท่าเดิม น้ำยาต่างชนิดใช้พร้อมกันได้</p>
    <div class="potion-help">${potions.map(p => `<div data-potion="${p.id}">${bottle(p.id)}
      <div><strong>${p.effect}</strong><p>${p.detail}</p></div></div>`).join("")}</div>
    <p>เกมจะจำบูสต์ตอนเหวี่ยงเบ็ด ปลาตัวนั้นยังได้ผลเดิมแม้หมดเวลาระหว่างเย่อ เย่อซ้ำ หรือเก็บไว้ขายทีหลัง</p>`);
}

export function initBag(screen) {
  const $ = id => screen.querySelector("#" + id);
  let busy = false;

  function render() {
    if (!screen.isConnected) return;
    const { items } = game.bag;
    const stock = potions.reduce((sum,p) => sum + (items[p.id] || 0), 0);
    const now = Date.now();
    const active = activeBoosts(game.bag, now).length;
    $("bagSummary").textContent = `น้ำยา ${num(stock)} ขวด · กำลังใช้ ${active} ชนิด`;
    $("bagBait").textContent = num(game.tackle.bait);
    $("bagSkinsCount").textContent = num(game.tackle.skins.length);
    $("bagShards").textContent = num(game.rankWallet.shards);
    $("bagTickets").textContent = num(game.rankWallet.tickets);
    const count = discoveries(game.museum);
    $("expeditionCount").textContent = `${count} / ${expeditionFish.length}`;
    $("expeditionJump").querySelector("b").textContent = `${count}/${expeditionFish.length}`;
    $("expeditionProgress").max = expeditionFish.length;
    $("expeditionProgress").value = count;
    const focus = document.activeElement?.dataset || {};
    $("bagGrid").innerHTML = potions.map(p => potionCard(p, now)).join("");
    $("expeditionFish").innerHTML = expeditionFish.map(targetCard).join("");
    $("expeditionRewards").innerHTML = expeditionRewards.map(r => rewardRow(r, count)).join("");
    if (focus.use) screen.querySelector(`[data-potion="${focus.use}"] :is(button,a)`)?.focus({preventScroll:true});
    if (focus.target) screen.querySelector(`[data-target="${focus.target}"]`)?.focus({preventScroll:true});
  }

  $("potionHelp").onclick = showHelp;
  function switchPanel(name) {
    screen.querySelector(".bag-layout").dataset.panel = name;
    $("stockJump").setAttribute("aria-pressed", name === "stock");
    $("expeditionJump").setAttribute("aria-pressed", name === "expedition");
  }
  $("stockJump").onclick = () => switchPanel("stock");
  $("expeditionJump").onclick = () => switchPanel("expedition");
  $("bagSkins").onclick = () => skinsDialog();
  $("expeditionFish").onclick = e => {
    const target = e.target.closest("[data-target]");
    if (!target) return;
    const fish = expeditionFish.find(f => f.questIndex === Number(target.dataset.target));
    const body = showFish(fish);
    body.insertAdjacentHTML("beforeend", `<p class="expedition-tip">เหยื่อกุ้งเพลิงช่วยล่อปลาชนิดนี้ ใช้คู่กับเบ็ดฟีนิกซ์เพื่อเพิ่มโอกาสอีกขั้น</p>
      <button type="button" class="primary-btn wide-btn" id="visitTarget">${icon("map")} ไปที่${waterById(fish.location).name}</button>`);
    body.querySelector("#visitTarget").onclick = () => { closePanel(); visitWater(fish.location); };
  };
  screen.addEventListener("click", async e => {
    const button = e.target.closest("[data-use],[data-reward]");
    if (!button || button.disabled || busy) return;
    const id = button.dataset.use;
    busy = true;
    try {
      const ok = id ? await usePotion(id) : await claimExpeditionReward(Number(button.dataset.reward));
      if (!ok) return toast("รายการเปลี่ยนไปแล้ว โปรดตรวจสอบกระเป๋าอีกครั้ง");
      sound("reward");
      const avatar = portraits.find(p => p.expeditionGoal === Number(button.dataset.reward));
      if (id) toast(`${potions.find(p => p.id === id).name} · เพิ่มเวลา ${POTION_MINUTES} นาที`);
      else toast(avatar ? "ปลดล็อกรูปโปรไฟล์" + avatar.name + " แล้ว" : "รับรางวัลหกสายน้ำแล้ว");
    } catch (error) {
      console.warn("Bag update failed", error);
      toast("บันทึกรายการไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      busy = false;
    }
  });
  document.addEventListener("club-save", render);
  document.addEventListener("club-boost-change", render);
  document.addEventListener("club-clock", () => {
    if (!screen.isConnected) return;
    const now = Date.now();
    for (const clock of $("bagGrid").querySelectorAll("time")) {
      const id = clock.closest("[data-potion]").dataset.potion;
      clock.textContent = timeLeft(game.bag.expiresAt[id], now);
    }
  });
  return { activate:render };
}
