import { game, changeSave, cloudSnapshot, readCloudSnapshot, restoreCloudSnapshot } from "./save.js";
import { backup, readBackup } from "./vault.js";
import { panel, toast } from "./ui.js";
import { sound } from "./audio.js";
import { fishArt, esc, num, statusBanner } from "./art.js";
import { equipped, gearImage } from "./equipment.js";
import { fishStatuses } from "./fish-rules.js";
import { bangkokDay, decorationNames } from "./island.js";
import { islandScene } from "./island-art.js";
import { character, boatArt, voyageFish } from "./adventure-art.js";
import { playChallenge } from "./challenge-ui.js";
import { guardians, guardianCount, forgePrice, boats, festivals, festivalAt, buyUpgrade, openChest } from "./expeditions.js";

const gold = n => num(n)+" G";
const price = cost => gold(cost.gold)+" · "+cost.ore+" แร่";
const affordable = cost => game.money >= cost.gold && game.voyage.ore >= cost.ore;
const date = n => n%100+"/"+Math.floor(n/100);
const go = (key,name,caption) => `<button class="voyage-tile" data-go="${key}">${name}<small>${caption}</small></button>`;
const titles = {harbor:"ท่าเรือผจญภัย",forge:"โรงตีเบ็ด",boat:"ออกเรือ",boss:"ผู้พิทักษ์แหล่งน้ำ",
  album:"สมุดหกสี",look:"ห้องแต่งตัว",decor:"จัดเกาะ",vault:"จุดกู้คืนในเครื่อง"};
function harbor(v) {
  const event = festivals[festivalAt(Date.now())];
  return `<div class="voyage-banner">${boatArt(v.boat)}<div><b>${v.boat ? boats[v.boat-1].name : "อู่เรือ"}</b>
    <small>${event ? "เทศกาล"+event.name+" กำลังจัดอยู่" : "สะสมกล่อง ล่าบอส และตามหาปลาลับ"}</small></div></div>
    <div class="voyage-grid">
    ${go("forge","โรงตีเบ็ด","กล่องสมบัติ "+v.chests+" ใบ")}
    ${go("boat","ออกเรือและเทศกาล","ปลาพิเศษ "+v.log.length+"/6")}
    ${go("boss","ท้าบอส","ชนะ "+v.guardians.length+"/"+guardians.length+" แห่ง")}
    ${go("album","สมุดหกสี","ครบ "+Object.values(game.museum).filter(f=>f.finishedAlbum).length+" ชนิด")}
    ${go("look","แต่งตัว","เปลี่ยนชุดและทรงผม")}
    ${go("decor","จัดเกาะ","บ้าน ต้นไม้ และสะพาน")}
    ${go("practice","ฝึกเย่อปลา","ฟรี ไม่ใช้เหยื่อ")}
    ${go("vault","สำรองเซฟ","บันทึกและกู้คืนในเครื่อง")}
    </div>`;
}
function forge(v) {
  const {rod} = equipped(game.tackle);
  const level = rod.level || 0;
  const next = forgePrice(level);
  return `<div class="voyage-banner"><img src="${gearImage("rod",rod.id)}" alt=""><div><b>${rod.name} +${level}</b>
    <small>พลังดึง +${2*level}% จากการตีบวก</small></div></div>
    <button class="primary-btn" id="forgeRod" data-id="${rod.id}" data-level="${level}" ${level===10 || !affordable(next) ? "disabled" : ""}>
      ${level===10 ? "สูงสุดแล้ว" : "ตีบวก +"+(level+1)+" · "+price(next)}</button>
    <p>ตีบวกคันที่สวมอยู่ สำเร็จทุกครั้ง เพิ่มพลังดึงขั้นละ 2% ถึง +10</p>
    <div class="island-line"><b>กล่องสมบัติ ×${v.chests}</b><button class="soft-btn" id="openChest" data-opened="${v.opened}" ${v.chests ? "" : "disabled"}>เปิดกล่อง</button></div>
    <p>จับปลาที่ท่าสำเร็จมีโอกาส 15% ได้กล่อง · ภายในมีแร่ 1–3 ชิ้น เงิน 100–500 G และโอกาส 5% ได้สกินปะการัง (การันตีกล่องที่ 20)</p>
    ${v.coral ? `<button class="soft-btn" id="coralSkin">${v.glow ? "ถอด" : "ใส่"}สกินปะการัง</button>` : "เปิดแล้ว "+v.opened+"/20 กล่อง"}`;
}
function boat(v) {
  const next = boats[v.boat];
  const trips = v.lastTrip === bangkokDay(Date.now()) ? v.trips : 0;
  function row(f,i,event) {
    const open = event ? festivalAt(Date.now()) === i : i < v.boat;
    return `<article class="island-line">${voyageFish(f)}
      <div><b>${f.water || f.name} ${v.log.includes(f.fish) ? "✓" : ""}</b>
        <small>${f.fish} ${event ? "· "+date(f.start)+"–"+date(f.end) : ""}</small></div>
      <button class="soft-btn" data-fight="${event ? "event" : "trip"}" data-index="${i}" ${open ? "" : "disabled"}>${open ? "ตกปลา" : event ? "รอเทศกาล" : "เรือ "+(i+1)}</button></article>`;
  }
  return `<div class="voyage-banner">${boatArt(v.boat)}<b>${boats[v.boat-1]?.name || "ซื้อเรือเพื่อเปิดน่านน้ำลับ"}</b></div>
    ${next ? `<button id="upgradeBoat" data-level="${v.boat}" class="primary-btn" ${affordable(next) ? "" : "disabled"}>${v.boat ? "อัปเกรดเป็น" : "ซื้อ"}${next.name} · ${price(next)}</button>` : ""}
    <p>ชนะครั้งแรกได้ 2 กล่องต่อชนิด · โบนัสออกเรือวันนี้ ${trips}/${v.boat} กล่อง (วันละ 1 กล่องต่อระดับเรือ)</p>
    ${boats.map((f,i)=>row(f,i,false)).join("")}
    <h3>เทศกาลประจำปี · เวลาไทย</h3>
    <p>เข้าร่วมฟรี ไม่ต้องใช้เรือ · ปลาพิเศษทั้งหกบันทึกในหน้านี้ แยกจากคลังและพิพิธภัณฑ์</p>
    ${festivals.map((f,i)=>row(f,i,true)).join("")}`;
}
function boss(v) {
  return `<p>จับปลาที่ท่าให้ครบตามจำนวนเพื่อท้าบอส ชนะครั้งแรกได้ 2 กล่องและเงินต่อแหล่งน้ำ</p>` +
    guardians.map((g,i) => {
      const count = guardianCount(game.museum,g);
      const won = v.guardians.includes(g.id);
      return `<article class="island-line"><span class="guardian">${fishArt(g.fish)}</span>
        <div><b>${g.name} · ${g.move}</b><small>${esc(g.fish.name)} · ${won ? "✓ รับแล้ว" : gold(g.gold)}</small></div>
        <button class="soft-btn" data-fight="boss" data-index="${i}" ${count < g.goal ? "disabled" : ""}>
          ${count < g.goal ? count+"/"+g.goal+" ตัว" : won ? "ท้าซ้ำ" : "ท้าบอส"}</button></article>`;
    }).join("");
}
function album() {
  return `<p>สะสมครบ 6 สถานะ รับอัตโนมัติ 25,000 G และ 3 กล่องต่อชนิด แม้ขายปลาแล้วก็ยังเก็บสีไว้</p>
    <input type="search" id="albumSearch" aria-label="ค้นหาชื่อปลา" placeholder="ค้นหาชื่อปลาที่จับได้">
    <div id="finishList"></div><div class="island-line"><button id="less" class="soft-btn">ก่อนหน้า</button><small></small><button id="more" class="soft-btn">ถัดไป</button></div>`;
}
function showAlbum(root) {
  const input = root.querySelector("input"), list = root.querySelector("#finishList");
  const prev = root.querySelector("#less"), next = root.querySelector("#more");
  const all = Object.entries(game.museum).sort(([,a],[,b])=>(b.finishes?.length||0)-(a.finishes?.length||0));
  let page = 0;
  function update() {
    const rows = all.filter(([name])=>name.includes(input.value.trim()));
    list.innerHTML = rows.slice(page*8,page*8+8).map(([name,e])=>`
      <article><b>${esc(name)} · ${e.finishes?.length||0}/6 ${e.finishedAlbum ? "✓ รับแล้ว" : ""}</b>
      <div>${fishStatuses.map(([s])=>e.finishes?.includes(s) ? statusBanner(s) : `<small>${s}</small>`).join("")}</div></article>`).join("") || "ไม่พบปลาที่จับได้";
    prev.disabled = page===0;
    next.disabled = page*8+8>=rows.length;
    prev.nextElementSibling.textContent = (page+1)+" / "+Math.max(1,Math.ceil(rows.length/8));
  }
  input.oninput = () => { page=0; update(); };
  prev.onclick = () => { page--; update(); };
  next.onclick = () => { page++; update(); };
  update();
}
function look(v) {
  return `<div class="voyage-banner">${character(v)}<b>นักตกปลาของฉัน</b></div>
    ${Object.entries({outfit:["หยก","ปะการัง","ม่วง","ทอง"],hair:["สั้น","ยาว","หยิก"]}).map(([key,labels]) =>
      `<h3>${key === "hair" ? "ทรงผม" : "เสื้อคลุม"}</h3><div class="decor-tools">${labels.map((text,i) =>
        `<button class="soft-btn" data-style="${key}" data-index="${i}" aria-pressed="${v[key]===i}">${text}</button>`).join("")}</div>`).join("")}
    <p>เพื่อนจะเห็นชุดนี้เมื่อคุณเข้าห้องตกปลา</p>`;
}
function decor() {
  return `<div id="landscapeEdit"></div>
    <p>เลือกของแล้วแตะจุดที่ต้องการบนเกาะ วางได้ 24 ชิ้น ใช้ลูกศรเลื่อนเป้าและ Enter เพื่อวางได้เช่นกัน</p>
    <div class="decor-tools">${Object.entries({...decorationNames,erase:"ลบใกล้จุด"}).map(([id,name])=>
      `<button class="soft-btn" data-piece="${id}">${name}</button>`).join("")}</div>
    <div class="island-line"><button class="soft-btn" id="undoPiece">ย้อนกลับ</button><button class="primary-btn" id="placePieces">บันทึก</button></div>`;
}
function editDecor(root,done) {
  const scene = root.querySelector("#landscapeEdit");
  const initial = game.island.decor;
  const history = [initial];
  const save = root.querySelector("#placePieces"), undo = root.querySelector("#undoPiece");
  let type = "palm", x=300, y=160;
  scene.tabIndex=0;
  scene.setAttribute("aria-label","วางของแต่งเกาะ");
  function draw() {
    scene.innerHTML = islandScene({...game.island,decor:history.at(-1)})+`<i style="left:${x/6}%;top:${y/2.36}%"></i>`;
    save.textContent = "บันทึก · "+history.at(-1).length+"/24";
    undo.disabled = history.length === 1;
    for (const btn of root.querySelectorAll("[data-piece]")) btn.setAttribute("aria-pressed",btn.dataset.piece===type);
  }
  function place() {
    const current = history.at(-1).slice();
    if (type === "erase") {
      if (!current.length) return;
      const distance = d=>Math.hypot(d.x-x,d.y-y);
      const nearest = current.reduce((a,b)=>distance(a)<distance(b)?a:b);
      if (distance(nearest)>55) return;
      current.splice(current.indexOf(nearest),1);
    } else if (current.length<24) current.push({x,y,type});
    else return;
    history.push(current);
    draw();
  }
  function move(a,b) {
    x=Math.max(24,Math.min(576,Math.round(a)));
    y=Math.max(95,Math.min(217,Math.round(b)));
    draw();
  }
  scene.onclick = e => {
    const r = scene.getBoundingClientRect();
    move((e.clientX-r.left)*600/r.width,(e.clientY-r.top)*236/r.height);
    place();
  };
  scene.onkeydown = e => {
    const arrows = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
    if (e.key==="Enter") place();
    else if (Object.hasOwn(arrows,e.key)) { e.preventDefault(); const [a,b]=arrows[e.key]; move(x+a,y+b); }
  };
  for (const btn of root.querySelectorAll("[data-piece]")) btn.onclick=()=>{ type=btn.dataset.piece; draw(); };
  undo.onclick=()=>{ if (history.length>1) history.pop(); draw(); };
  save.onclick=async()=>{
    save.disabled=true;
    try {
      const ok = await changeSave(s=>{
        if (JSON.stringify(s.island.decor)!==JSON.stringify(initial)) return false;
        s.island.decor=history.at(-1);
        return true;
      });
      if (root.isConnected && ok) done();
      else toast("เกาะถูกแก้จากแท็บอื่น กรุณาเปิดใหม่");
    } catch { toast("บันทึกไม่ได้"); }
    finally { save.disabled=false; }
  };
  draw();
}
function vault() {
  return `<p>เก็บจุดกู้คืนด้วย IndexedDB บนเบราว์เซอร์นี้ 1 จุดต่อรหัสผู้เล่น การล้างข้อมูลเว็บไซต์จะลบจุดนี้ด้วย ใช้เซฟคลาวด์เพื่อสำรองข้ามเครื่อง</p>
    <p role="status">กำลังตรวจสอบ…</p>
    <button class="soft-btn" id="savePoint" disabled>สำรองตอนนี้</button>
    <button class="primary-btn" id="restorePoint" disabled>กู้คืน</button>`;
}
async function manageBackup(root) {
  const status = root.querySelector('[role="status"]');
  const write = root.querySelector("#savePoint"), restore = root.querySelector("#restorePoint");
  const id = game.playerId;
  try {
    const slot = await readBackup(id);
    if (slot) {
      const {progress} = readCloudSnapshot(slot.data);
      status.textContent = new Date(slot.time).toLocaleString("th-TH")+" · Lv."+progress.currentLevel+" · "+gold(progress.money);
      restore.disabled = progress.playerId !== id;
    } else status.textContent = "ยังไม่มีจุดกู้คืน";
    write.disabled = false;
    write.onclick = async () => {
      if (slot && !confirm("แทนที่จุดกู้คืนเดิมด้วยเซฟปัจจุบัน?")) return;
      write.disabled = restore.disabled = true;
      try {
        const data = cloudSnapshot();
        if (readCloudSnapshot(data).progress.playerId !== id) throw new Error();
        await backup(id,data);
        await manageBackup(root);
      } catch { status.textContent = "สำรองไม่สำเร็จ โปรดตรวจพื้นที่จัดเก็บ"; write.disabled = false; }
    };
    restore.onclick = async () => {
      if (!confirm("แทนที่ความคืบหน้าปัจจุบันด้วยจุดกู้คืนแล้วโหลดเกมใหม่?")) return;
      write.disabled = restore.disabled = true;
      try {
        if (await restoreCloudSnapshot(slot.data,cloudSnapshot(),()=>game.playerId===id && root.isConnected)) {
          location.reload();
          return;
        }
        status.textContent = "จบการตกปลาและรอส่งคะแนนให้เรียบร้อยก่อนกู้คืน";
      } catch { status.textContent = "กู้คืนไม่สำเร็จ"; }
      write.disabled = restore.disabled = false;
    };
  } catch { status.textContent = "ไม่สามารถเปิดจุดกู้คืนได้"; }
}
const views = {harbor,forge,boat,boss,album,look,decor,vault};
export function expedition(back,key="harbor",note="") {
  const home = () => expedition(back);
  const redraw = msg => expedition(back,key,msg);
  const v = game.voyage;
  const body = panel(titles[key],`<section class="island-content expedition">
    <div class="voyage-stats"><span>${gold(game.money)}</span><span>แร่ ${num(v.ore)}</span><span>กล่อง ${num(v.chests)}</span></div>
    ${note ? `<p class="island-note" role="status">${esc(note)}</p>` : ""}
    ${views[key](v)}</section>`,{wide:true,back:key==="harbor" ? back : home});
  const root = body.querySelector(".expedition");
  if (key==="decor") return editDecor(root,back);
  if (key==="vault") return manageBackup(root);
  if (key==="album") return showAlbum(root);
  root.onclick = async e => {
    const btn = e.target.closest("button");
    if (!btn || btn.disabled || root.inert) return;
    const {go,fight,index,style,id,level,opened} = btn.dataset;
    if (go==="practice") return playChallenge("practice",0,home);
    if (go) return expedition(back,go);
    if (fight) return playChallenge(fight,Number(index),()=>redraw(""));
    root.inert=true;
    let result;
    try {
      result = await changeSave(s=>{
        if (style) { s.voyage[style]=Number(index); return "เปลี่ยนแล้ว"; }
        if (btn.id==="coralSkin" && s.voyage.coral) { s.voyage.glow=!v.glow; return "เปลี่ยนสกินแล้ว"; }
        if (btn.id==="openChest") {
          const loot = openChest(s,Number(opened));
          if (loot) return "ได้รับ "+gold(loot.gold)+" · แร่ "+loot.ore+" ชิ้น"+(loot.skin ? " · สกินปะการัง!" : "");
        }
        if (btn.id==="forgeRod" && s.tackle.rod===id && buyUpgrade(s,"rod",id,Number(level))) return "ตีบวกสำเร็จ";
        if (btn.id==="upgradeBoat" && buyUpgrade(s,"boat",null,Number(level))) return "ปลดล็อก "+boats[Number(level)].water;
      });
      if (result) sound("reward");
    } catch { result="บันทึกไม่สำเร็จ"; }
    if (root.isConnected && document.getElementById("clubDialog").open) redraw(result || "ข้อมูลเปลี่ยน กรุณาตรวจสอบอีกครั้ง");
  };
}
