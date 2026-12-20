import { tugWindow, emotes as emojis } from "./crew.js";
import { panel, closePanel, toast } from "./ui.js";
import { game, changeSave } from "./save.js";
import { roomRequest, setActiveRoom } from "./online.js";
import { claimRound } from "./expeditions.js";
import { character } from "./adventure-art.js";
import { esc, num, fishArt } from "./art.js";

const $ = id=>document.getElementById(id);
const phases = {ready:"พร้อม",casting:"เหวี่ยงเบ็ด",waiting:"รอปลา",reeling:"เย่อปลา",caught:"จับได้",escaped:"ปลาหลุด",offline:"ออฟไลน์"};
const messages = {offline:"ต้องเชื่อมต่อเซิร์ฟเวอร์เกมเพื่อเปิดห้อง",missing:"ไม่พบห้องหรือห้องหมดอายุ",
  full:"ห้องเต็มแล้ว",started:"เริ่มแข่งแล้ว เข้าร่วมได้เฉพาะผู้เล่นเดิม",start:"รอเจ้าห้องและผู้เล่นออนไลน์อย่างน้อย 2 คน",
  ineligible:"ต้องมีปลาที่เซิร์ฟเวอร์ยืนยันอย่างน้อย 1 ตัว และจบการแข่งขันก่อน"};
const lastRoom = "club.lastRoom";
let socket, state, offset=0, timer, connecting=false, announced="", finished=false;
let renderPanel, roomRoot;
const remaining = () => Math.max(0,Math.ceil((state.end-Date.now()-offset)/1000));
const open = () => roomRoot?.isConnected && $("clubDialog").open;
const render = note => { if (open()) renderPanel(note); };
const send = data => { if (socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify(data)); };
const clock = n => Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
const online = p=>p.phase!=="offline";
const status = () => !state.end ? "รอเริ่มแข่ง" : remaining() ? clock(remaining()) : "จบรอบ";

const emotes = () => emojis.map(e=>`<button data-emoji="${e}">${e}</button>`).join("");
export const roomBusy = () => connecting || !!(state && (!state.end || remaining()));
export function signalPhase(phase) {
  if (state && Object.hasOwn(phases,phase)) send({op:"phase",phase});
}
function clearRoom(note) {
  clearInterval(timer);
  socket=null;
  state=null;
  connecting=false;
  setActiveRoom();
  $("roomHud").hidden=true;
  $("crewWater").replaceChildren();
  render(note);
}
function cueTeam() {
  const button = $("teamPull");
  if (!button || !state) return;
  const {index,active,seconds} = tugWindow(state.end,Date.now()+offset);
  const players = state.tugs?.index===index ? state.tugs.players : [];
  const held = players.includes(state.self);
  button.disabled = held || !active;
  const label = !active ? "รอดึงพร้อมกัน" : !held ? "ดึงบอสเลย!" :
    players.length<2 ? "ดึงแล้ว · รอเพื่อน" : "ดึงสำเร็จ "+players.length+" คน";
  button.textContent = label+" · "+seconds+" วิ";
}
function updateClock() {
  cueTeam();
  if (!state) return;
  for (const el of document.querySelectorAll("[data-room-clock]")) el.textContent=status();
  if (state.end && !remaining() && !finished) {
    finished=true;
    send({op:"sync"});
    toast("จบรอบ · เปิดห้องเพื่อรับรางวัล");
    render();
  }
}
function paintWater() {
  $("roomHud").hidden=false;
  $("roomHud").innerHTML=`<span data-room-clock>${status()}</span> · บอส ${state.end ? state.hp+" HP" : state.players.length+"/8"}`;
  const crew=state.players.filter(online);
  $("crewWater").innerHTML=crew.map((p,i)=>`<div class="peer" data-self="${p.id===state.self}" data-phase="${p.phase}"
      style="left:${(i+.5)*100/crew.length}%">${character(p)}<b>${p.id===state.self ? "ฉัน" : esc(p.name)}</b>
      <img src="./assets/ui/bobber.png" alt=""></div>`).join("");
}
async function connect(op,code) {
  if (connecting || state) return;
  connecting=true;
  render("กำลังเข้าห้อง…");
  const auth=await roomRequest(op,code);
  if (auth.error || !auth.token) return clearRoom(messages[auth.error] || "เชื่อมต่อไม่ได้");
  const url=new URL("./api/rank/live",location.href);
  url.protocol=url.protocol==="https:" ? "wss:" : "ws:";
  url.searchParams.set("code",auth.code);
  let ws;
  try { ws=new WebSocket(url); }
  catch { return clearRoom(messages.offline); }
  socket=ws;
  const timeout=setTimeout(()=>{ if (socket===ws && !state) ws.close(); },8000);
  ws.onopen=()=>ws.send(JSON.stringify({token:auth.token}));
  ws.onclose=e=>{
    clearTimeout(timeout);
    if (socket!==ws) return;
    const note=e.code===4002 ? "เปิดห้องจากอีกแท็บแล้ว" : "การเชื่อมต่อสิ้นสุด กดเข้าห้องเพื่อเชื่อมต่ออีกครั้ง";
    clearRoom(note);
    toast(note);
  };
  ws.onmessage=e=>{
    if (socket!==ws) return;
    const next=JSON.parse(e.data);
    if (next.error) return render(messages[next.error]);
    const first=!state;
    const started=state && !state.end && next.end;
    const won=state?.hp>0 && !next.hp;
    const teamHit=next.tugs?.players.length>=2 && next.hp<state?.hp && next.tugs.players.length!==state?.tugs?.players.length;
    offset=next.now-Date.now();
    state=next;
    if (first) {
      clearTimeout(timeout);
      connecting=false;
      finished=false;
      sessionStorage.setItem(lastRoom,state.code);
      setActiveRoom(state.code);
      timer=setInterval(updateClock,500);
      signalPhase($("scene").dataset.state);
      announced=state.latest?.sequence;
    }
    let note="";
    if (started) note="เริ่มแข่งขันแล้ว! กลับไปตกปลาที่ท่า";
    const {latest,emoji,players}=state;
    const name=id=>players.find(p=>p.id===id)?.name || "";
    if (emoji) note=name(emoji.id)+" "+emoji.value;
    if (latest && announced!==latest.sequence) {
      announced=latest.sequence;
      if (latest.tier>=1) note=name(latest.id)+" จับได้ "+latest.fish;
    }
    if (teamHit) note="ดึงบอสพร้อมกัน "+next.tugs.players.length+" คน!";
    if (won) note=(note ? note+" · " : "")+"ทีมพิชิตบอสแล้ว!";
    if (note) toast(note);
    paintWater();
    render(note);
  };
}

export function showRoom(back=null) {
  const body=panel("ห้องตกปลากับเพื่อน",'<section class="island-content expedition" id="roomPanel"></section>',{wide:true,back});
  const root=roomRoot=body.querySelector("#roomPanel");
  let lastNote="";
  renderPanel=note=>{
    if (note || lastNote==="กำลังเข้าห้อง…") lastNote=note;
    const info=lastNote ? `<p class="island-note" role="status">${esc(lastNote)}</p>` : "";
    if (!state) {
      root.innerHTML=`${info}
        <div class="voyage-banner">${character(game.voyage)}<div><b>ร่วมแรงล่าบอส · 2–8 คน</b><small>สะสมคะแนนใน 5 นาที</small></div></div>
        <p>ทุกคนที่มีรหัสเข้าห้องได้ก่อนเริ่มเกม ผู้เล่นจะเห็นชื่อ ชุด สถานะตกปลา และผลจับในห้อง</p>
        <button class="primary-btn" id="createRoom" ${connecting ? "disabled" : ""}>สร้างห้องส่วนตัว</button>
        <form id="joinRoom"><input aria-label="รหัสห้อง" name="code" autocomplete="off" maxlength="8" required placeholder="รหัสห้อง 8 ตัว" value="${esc(sessionStorage.getItem(lastRoom))}">
          <button class="soft-btn" ${connecting ? "disabled" : ""}>เข้าห้อง</button></form>
        <p>เล่นได้บนเซิร์ฟเวอร์ออนไลน์ ตั้งชื่อในโปรไฟล์และเปลี่ยนชุดที่ท่าเรือผจญภัยก่อนเข้าห้อง</p>`;
      root.querySelector("form").onsubmit=e=>{
        e.preventDefault();
        connect("join",e.target.elements.code.value.trim().toUpperCase());
      };
      return;
    }
    const {players,self,host,code,hp,max,end}=state;
    const active=players.filter(online);
    const canStart=host===self || !active.some(p=>p.id===host);
    const over=end && !remaining();
    root.innerHTML=`${info}
      <div class="island-line"><b>ห้อง ${code}</b><button class="soft-btn" id="copyRoom">คัดลอกรหัส</button><b data-room-clock>${status()}</b></div>
      ${end ? `<div class="voyage-banner crew-boss">${fishArt({name:"เทพเจ้าแห่งคลื่นทะเล",location:"sea"},true)}<div><b>บอสอสูรคลื่น · ${hp ? hp+" / "+max+" HP" : "ชนะแล้ว!"}</b>
        <progress value="${hp}" max="${max}" aria-label="เลือดบอส"></progress></div></div>` : ""}
      ${end && hp && !over ? '<button class="soft-btn" id="teamPull" disabled>รอดึงพร้อมกัน</button><small>ดึงพร้อมเพื่อนช่วง 5 วิเดียวกัน อย่างน้อย 2 คน ลดเลือดบอสคนละ 10 HP</small>' : ""}
      ${!end && canStart ? `<button id="startMatch" class="primary-btn" ${active.length<2 ? "disabled" : ""}>เริ่มแข่ง · ${active.length}/8 คน</button>` : ""}
      <div class="room-emotes">${emotes()}</div>
      ${over ? '<button class="primary-btn" id="roomReward">รับรางวัลจบรอบ</button>' :
        '<button class="primary-btn" id="playRoom">ไปตกปลาที่ท่า</button>'}
      ${[...players].sort((a,b)=>a.place-b.place).map(p=>`<article class="island-line">${character(p)}
        <div><b>${esc(p.name)}${p.id===self ? " (ฉัน)" : ""}</b><small>${phases[p.phase]} · ${p.caught} ตัว</small></div>
        <strong>#${p.place} · ${p.score}</strong></article>`).join("")}
      <p>เหวี่ยงใหม่ในแหล่งน้ำปกติและให้เซิร์ฟเวอร์ยืนยันก่อนหมดเวลา ได้ 10–40 แต้มตามความหายาก แต้มช่วยลดเลือดบอสด้วย</p>
      <p>มีคะแนนรับ 5 G ต่อแต้มและ 1 กล่อง · อันดับหนึ่งและชนะบอสได้เพิ่มอย่างละ 1 กล่อง รับภายใน 1 ชั่วโมงหลังจบรอบ</p>
      <button id="leaveRoom" class="soft-btn">ออกจากห้อง</button>`;
    cueTeam();
  };
  root.onclick=async e=>{
    const btn=e.target.closest("button");
    if (!btn || btn.disabled) return;
    if (btn.dataset.emoji) return send({op:"emoji",emoji:btn.dataset.emoji});
    switch (btn.id) {
      case "createRoom": return connect("create");
      case "copyRoom":
        try { await navigator.clipboard.writeText(state.code); render("คัดลอกรหัสแล้ว"); }
        catch { render("จดรหัสที่แสดงด้านบน"); }
        break;
      case "teamPull": send({op:"tug"}); break;
      case "startMatch": send({op:"start"}); break;
      case "playRoom": closePanel(); location.hash="game"; break;
      case "leaveRoom":
        send({op:"leave"});
        socket.close();
        if (!state.end) sessionStorage.removeItem(lastRoom);
        clearRoom("ออกจากห้องแล้ว");
        break;
      case "roomReward": {
        btn.disabled=true;
        const room=state;
        const prize=await roomRequest("reward",room.code);
        if (state!==room && state?.code!==room.code) return;
        if (prize.error) return render(messages[prize.error] || "ยังรับไม่ได้");
        try {
          const paid=await changeSave(s=>claimRound(s,prize));
          render(paid ? "ได้รับ "+num(prize.gold)+" G · "+prize.chests+" กล่อง" : "รับรอบนี้แล้ว");
        } catch { render("บันทึกไม่สำเร็จ ลองรับอีกครั้ง"); }
      }
    }
  };
  renderPanel();
}
$("roomHud").onclick=()=>showRoom();
document.addEventListener("visibilitychange",()=>{ if (!document.hidden) send({op:"sync"}); });
