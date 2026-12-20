import { game, changeSave } from "./save.js";
import { createBattle, setPull, advanceBattle, styles } from "./battle.js";
import { equipped } from "./equipment.js";
import { challenge, completeChallenge } from "./expeditions.js";
import { fishArt, esc } from "./art.js";
import { voyageFish } from "./adventure-art.js";
import { panel, toast, reducedMotion } from "./ui.js";
import { sound } from "./audio.js";

export function playChallenge(kind,index,back) {
  const target = challenge(game,kind,index,Date.now());
  if (!target) return toast("ยังไม่เปิดให้ท้าทาย");
  const practice = kind === "practice", boss = kind === "boss";
  const tier = practice ? 0 : boss ? 4+Math.floor(index/6) : 2+index;
  const style = target.style || ["dash","power","feint"][index];
  const b = createBattle({},equipped(game.tackle),Math.random,{tier,style,strength:1});
  if (boss) {
    b.rise *= target.rise;
    b.shock *= target.shock;
    b.speed /= target.endurance;
    // Guardians cannot be exhausted into the automatic landing phase.
    b.stress = 0;
  }
  const art = practice ? fishArt({name:"ปลานิล",location:"river"},true) :
    boss ? fishArt(target.fish,true) : voyageFish(target);
  const body = panel(practice || boss ? target.name : target.fish,`
    <section class="duel">
      <div class="duel-water">${art}<b>${boss ? target.move : styles[style]}</b></div>
      <strong role="status">กดค้างเพื่อดึง · ปล่อยเพื่อผ่อนสาย</strong>
      <div class="duel-track" role="meter" aria-label="แรงตึง" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <progress aria-label="ดึงได้" value="0" max="1"></progress>
      <button type="button" class="primary-btn" id="duelPull">กดค้างเพื่อเริ่ม · Space</button>
      <small>เลี้ยงขีดให้อยู่ในแถบเขียว ระวังปลายแดงทั้งสองข้าง · ไม่เสียเหยื่อ ไม่คิด RP</small>
    </section>`,{back});
  const root = body.querySelector(".duel");
  const track = root.querySelector(".duel-track"), bar = root.querySelector("progress");
  const pull = root.querySelector("button"), cue = root.querySelector("strong");
  const fish = root.querySelector(".duel-water > :first-child");
  let last = 0, started = false, pointer = null;
  const live = () => root.isConnected && document.getElementById("clubDialog").open;
  function hold() {
    if (b.outcome) return;
    if (!started) { started = true; last = performance.now(); requestAnimationFrame(tick); }
    setPull(b,true);
  }
  pull.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    pull.setPointerCapture(pointer);
    hold();
  };
  pull.onlostpointercapture = pull.onpointercancel = pull.onpointerup = e => {
    if (pointer === e.pointerId) { pointer = null; setPull(b,false); }
  };
  pull.onkeydown = e => {
    if (["Space","Enter"].includes(e.code)) { e.preventDefault(); if (!e.repeat) hold(); }
  };
  pull.onkeyup = e => { if (["Space","Enter"].includes(e.code)) setPull(b,false); };
  pull.onblur = () => setPull(b,false,true);
  pull.focus({preventScroll:true});
  function draw() {
    track.style.setProperty("--from",b.greenStart*100+"%");
    track.style.setProperty("--to",b.greenEnd*100+"%");
    track.firstElementChild.style.left = b.tension*100+"%";
    track.setAttribute("aria-valuenow",Math.round(b.tension*100));
    bar.value = b.progress;
    if (!reducedMotion() && fish) fish.style.transform = "translateX("+b.offset*35+"%)";
    if (!started) return;
    const release = ["warning","rush"].includes(b.move) || b.tension >= b.greenEnd-.05;
    const tip = b.move === "dead" ? "กดค้างเพื่อดึงขึ้นฝั่ง" :
      b.tension < .27 ? "สายหย่อน · รีบดึง" : release ? "ปล่อย! ผ่อนสาย" :
      b.move === "feint" ? "ระวังปลาหลอก" : "ดึงเข้าหาแถบเขียว";
    if (cue.textContent !== tip) cue.textContent = tip;
    const label = (b.holding ? "กำลังดึง" : "ดึง") + " · " + Math.floor(b.progress*100)+"%";
    if (pull.textContent !== label) pull.textContent = label;
  }
  function tick(now) {
    if (!live()) return;
    if (!document.hidden) advanceBattle(b,Math.max(0,Math.min(.06,(now-last)/1000)));
    last = now;
    draw();
    if (b.outcome) finish();
    else requestAnimationFrame(tick);
  }
  async function finish() {
    pull.disabled = true;
    const caught = b.outcome === "caught";
    sound(caught ? "catch" : "escape",tier);
    let result = caught ? "ฝึกสำเร็จ! พร้อมตกปลาที่ท่าแล้ว" :
      b.outcome === "broken" ? "สายขาด · ลองปล่อยเร็วกว่านี้" : "สายหย่อน · กดดึงก่อนถึงขอบซ้าย";
    if (caught && !practice) {
      try { result = await changeSave((s,now)=>completeChallenge(s,kind,index,now)) || "หมดเวลากิจกรรม"; }
      catch { result = "บันทึกไม่สำเร็จ กรุณาลองใหม่"; }
    }
    if (!live()) return;
    cue.textContent = result;
    pull.outerHTML = '<button class="primary-btn">'+esc(caught ? "กลับ" : "ลองอีกครั้ง")+'</button>';
    root.querySelector("button").onclick = caught ? back : () => playChallenge(kind,index,back);
  }
  draw();
}
