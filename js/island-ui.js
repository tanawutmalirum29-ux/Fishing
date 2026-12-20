import { showRoom } from "./room-ui.js";
import { expedition } from "./expedition-ui.js";
import { coin, esc, fishArt, icon, num } from "./art.js";
import { sound } from "./audio.js";
import { aquarium, islandScene } from "./island-art.js";
import { bangkokDay, buildings, checkInInfo, dayPrize, editIsland, tankLimit, tankView, themes, voyageProgress } from "./island.js";
import { hasCaught } from "./journal.js";
import { compareGuideFish, speciesByName } from "./locations.js";
import { game, changeSave } from "./save.js";
import { panel } from "./ui.js";
import { showFriends } from "./friends-ui.js";

const tabs = {home:"เกาะฉัน",tank:"ตู้ปลา",rewards:"รางวัล",friends:"เพื่อน"};
const price = amount => coin + " " + num(amount) + " G";
const message = text => `<p class="island-note" role="status">${esc(text)}</p>`;

function home() {
  const s = game.island;
  const daily = checkInInfo(s,Date.now());
  return `${islandScene(s)}
    <div class="harbor-actions">
      <button class="primary-btn" id="expeditionHub">ผจญภัย · ตีเบ็ด${game.voyage.chests ? " ("+game.voyage.chests+")" : ""}</button>
      <button class="soft-btn" id="editIsland">จัดเกาะ</button>
      <button class="soft-btn" id="crewRoom">ห้องตกปลา</button>
    </div>
    <button class="island-callout" data-tab="rewards">${icon("award")} ${daily.available ?
      "เช็กอินวันที่ "+daily.day+" · รับ "+price(daily.gold) : "เช็กอินแล้ว · ดูภารกิจสะสม"} ${icon("chevron-right")}</button>
    <div class="island-line"><h3>พัฒนาเกาะ</h3><b>${price(game.money)}</b></div>
    ${buildings.map(({id,name,prices,stages}) => {
      const level = s.levels[id], cost = prices[level];
      return `<article class="island-line">
        <div><b>${name} · Lv.${level+1}</b><small>${stages[level]}${cost ? " → "+stages[level+1] : ""}</small></div>
        <button class="soft-btn" data-edit="upgrade" data-id="${id}" data-level="${level}"
          ${!cost || game.money < cost ? "disabled" : ""}>${cost ? "อัปเกรด "+price(cost) : "สูงสุดแล้ว"}</button>
      </article>`;
    }).join("")}
    <p>อัปเกรดเพื่อเปลี่ยนหน้าตาเกาะ ไม่มีผลต่อการตกปลา</p>`;
}

function tank() {
  const s = game.island;
  const fed = s.feedDay >= bangkokDay(Date.now());
  return `${aquarium(tankView(game),fed)}
    <div class="island-line"><h3>ตู้ปลาของฉัน · ${s.tank.length}/${tankLimit}</h3>
      <button class="soft-btn" data-edit="feed" ${!s.tank.length || fed ? "disabled" : ""}>${fed ? "ให้อาหารแล้ว ♥" : "ให้อาหาร"}</button></div>
    <div class="tank-chips">${s.tank.map(name => `<button data-edit="remove" data-id="${esc(name)}"
      aria-label="นำ${esc(name)}ออกจากตู้">${esc(name)} ${icon("x-lg")}</button>`).join("")}</div>
    <button class="primary-btn" id="pickFish" ${s.tank.length >= tankLimit ? "disabled" : ""}>${icon("collection")} เลือกปลาจากพิพิธภัณฑ์</button>
    <p>แสดงสถานะสูงสุดที่บันทึกไว้แม้ขายแล้ว ปลาในคลังยังอยู่ครบ · ให้อาหารฟรีวันละครั้ง (รวม ${num(s.feeds)} ครั้ง)</p>
    <button class="island-callout" id="chooseSkin">${icon("shop")} ร้านสกินตู้ปลา · ${themes.find(t=>t.id===s.theme).name} ${icon("chevron-right")}</button>`;
}

export function showSkins(back=null) {
  const body = panel("ร้านสกินตู้ปลา",'<section id="skinMarket" class="island-content"></section>',{wide:true,back});
  const root = body.querySelector("#skinMarket");
  let selected = game.island.theme;
  function draw(note="") {
    const s = game.island;
    const choice = themes.find(t=>t.id===selected);
    const owned = s.owned.includes(selected);
    const active = s.theme === selected;
    const missing = !owned && choice.price > game.money;
    const caption = active ? "ใช้อยู่" : owned ? "ใช้สกินนี้" : choice.days ? "เช็กอินต่อเนื่อง "+choice.days+" วัน" :
      missing ? "ขาดอีก "+num(choice.price-game.money)+" G" : "ซื้อและใช้ · "+num(choice.price)+" G";
    root.innerHTML = `<div class="island-line"><h3>${choice.name}</h3><b>${price(game.money)}</b></div>
      ${aquarium({...tankView(game),theme:selected})}
      <button id="applySkin" class="primary-btn" ${active || !owned && (choice.days || missing) ? "disabled" : ""}>${caption}</button>
      ${note ? message(note) : "<p>แตะภาพเพื่อทดลองฟรี · ซื้อครั้งเดียว เปลี่ยนกลับได้ตลอด</p>"}
      <div class="tank-themes">${themes.map(t =>
        `<button class="soft-btn" data-skin="${t.id}" aria-pressed="${selected === t.id}">
          <span class="skin-thumb" data-theme="${t.id}"></span>
          ${t.name}<small>${s.theme === t.id ? "✓ ใช้อยู่" : s.owned.includes(t.id) ? "เป็นเจ้าของ" :
            t.days ? "เช็กอิน "+t.days+" วันติด" : price(t.price)}</small>
        </button>`).join("")}</div>
      <button class="soft-btn" id="returnTank">ไปที่ตู้ปลาของฉัน</button>`;
    root.querySelector("#returnTank").onclick = () => showIsland("tank");
    root.querySelector(".tank-themes").onclick = e => {
      const btn = e.target.closest("[data-skin]");
      if (!btn) return;
      selected = btn.dataset.skin;
      draw();
      root.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      body.scrollTop = 0;
    };
    root.querySelector("#applySkin").onclick = async e => {
      const button = e.currentTarget;
      button.disabled = true;
      root.querySelector(".tank-themes").inert = true;
      let result;
      try {
        const ok = await changeSave((state,now) => editIsland(state,now,"theme",choice.id));
        if (ok) sound(owned ? "inspect" : "coin");
        result = ok ? "ใช้สกิน"+choice.name+"แล้ว" : "กรุณาตรวจสอบเงินและสกินอีกครั้ง";
      } catch { result = "บันทึกสกินไม่สำเร็จ"; }
      if (root.isConnected && document.getElementById("clubDialog").open) draw(result);
    };
  }
  draw();
}

function rewards() {
  const {available,day,streak,gold} = checkInInfo(game.island,Date.now());
  const progress = voyageProgress(game);
  return `<div class="island-line"><h3>เช็กอินต่อเนื่อง ${num(streak)} วัน</h3>
    <button class="primary-btn" data-edit="daily" ${available ? "" : "disabled"}>${available ? "รับ "+price(gold) : "รับแล้ววันนี้"}</button></div>
    <div class="calendar">${Array.from({length:30},(_,i) => {
      const d = i+1, paid = d < day || d === day && !available;
      return `<div data-today="${day === d}" data-paid="${paid}" title="วันที่ ${d} · ${num(dayPrize(d))} G">
        ${paid ? "✓ " : ""}${d}${d === 7 || d === 30 ? " ★" : ""}</div>`;
    }).join("")}</div>
    <p>ปลดล็อกธีมจันทร์กระจ่างวันที่ 7 และแสงเหนือวันที่ 30 · เริ่มรอบใหม่ทุก 30 วัน รับก่อนเที่ยงคืนเวลาไทย ขาดวันเริ่มใหม่ ธีมที่ได้แล้วจะอยู่ถาวร</p>
    <h3>ภารกิจสะสม · ${progress.filter(v => v.paid).length}/${progress.length}</h3>
    ${progress.sort((a,b)=> Number(b.count>=b.goal && !b.paid)-Number(a.count>=a.goal && !a.paid)).map(v =>
      `<article class="island-line">
        <div><b>${v.catches ? "จับปลาสำเร็จ" : "สะสมชนิดปลา"} · ${num(Math.min(v.count,v.goal))}/${num(v.goal)}</b>
          <progress value="${Math.min(v.count,v.goal)}" max="${v.goal}" aria-label="ความคืบหน้า"></progress></div>
        <button class="soft-btn" data-edit="voyage" data-id="${v.id}" ${v.paid || v.count<v.goal ? "disabled" : ""}>
          ${v.paid ? "✓ รับแล้ว" : (v.count>=v.goal ? "รับ " : "")+price(v.gold)}</button>
      </article>`).join("")}`;
}

function pickFish() {
  const body = panel("เลือกปลาเข้าตู้",`<section id="aquariumPicker">
    <input type="search" placeholder="ค้นหาปลาที่เคยจับ" aria-label="ค้นหาปลาที่เคยจับ">
    <div class="tank-grid"></div>
    <div class="island-line"><button class="soft-btn" id="prevTank">ก่อนหน้า</button>
      <span role="status"></span><button class="soft-btn" id="nextTank">ถัดไป</button></div></section>`,
    {wide:true,back:()=>showIsland("tank")});
  const root = body.querySelector("#aquariumPicker");
  const search = root.querySelector("input"), grid = root.querySelector(".tank-grid");
  const prev = root.querySelector("#prevTank"), next = root.querySelector("#nextTank");
  const pageSize = 12;
  let page = 0;
  function update() {
    const options = [...speciesByName.values()].filter(f => hasCaught(game.museum,f.name)
      && !game.island.tank.includes(f.name) && f.name.includes(search.value.trim())).sort(compareGuideFish);
    const rows = options.slice(page*pageSize,(page+1)*pageSize);
    grid.innerHTML = rows.map(f => `<button class="soft-btn" data-edit="add" data-id="${esc(f.name)}">
      ${fishArt({...f,status:game.museum[f.name]?.bestStatus},true)}${esc(f.name)}</button>`).join("") || "<p>ไม่พบปลาเพิ่ม · ลองจับชนิดใหม่ก่อนนะ</p>";
    root.querySelector('[role="status"]').textContent = (page+1)+" / "+Math.max(1,Math.ceil(options.length/pageSize));
    prev.disabled = !page;
    next.disabled = (page+1)*pageSize >= options.length;
  }
  prev.onclick = () => { page--; update(); };
  next.onclick = () => { page++; update(); };
  search.oninput = () => { page = 0; update(); };
  grid.onclick = e => saveAction(e.target.closest("[data-edit]"),root,"tank");
  update();
}

async function saveAction(button,root,tab) {
  if (!button || button.disabled) return;
  const {edit,id,level} = button.dataset;
  const top = document.getElementById("dialogBody").scrollTop;
  button.disabled = true;
  let result;
  try {
    const ok = await changeSave((state,now) => editIsland(state,now,edit,id,Number(level)));
    if (ok) sound(["daily","voyage"].includes(edit) ? "reward" : "inspect");
    result = ok ? {daily:"รับรางวัลวันนี้แล้ว",voyage:"รับเงินภารกิจแล้ว",feed:"อิ่มแล้ว เจอกันพรุ่งนี้ ♥",
      add:"เพิ่มปลาเข้าตู้แล้ว",remove:"นำปลาออกแล้ว",theme:"เปลี่ยนธีมแล้ว",upgrade:"อัปเกรดสำเร็จ"}[edit] : "ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง";
  } catch { result = "บันทึกไม่สำเร็จ โปรดตรวจพื้นที่ว่าง"; }
  if (root.isConnected && document.getElementById("clubDialog").open)
    showIsland(tab,result,edit === "add" ? 0 : top);
}

export function showIsland(tab="home",note="",top=0) {
  const daily = checkInInfo(game.island,Date.now()).available;
  const body = panel(({home:"เกาะส่วนตัว",tank:"ตู้ปลาของฉัน",rewards:"สมบัติรายวัน",friends:"ท่าเรือเพื่อน"})[tab],`<section id="islandHub" data-current="${tab}">
    <div class="island-tabs">${Object.entries(tabs).map(([key,label]) =>
      `<button data-tab="${key}" aria-pressed="${tab===key}">${label}${key === "rewards" && daily ? " •" : ""}</button>`).join("")}</div>
    ${note ? message(note) : ""}
    <section class="island-content">${tab === "friends" ? "" : {home,tank,rewards}[tab]()}</section></section>`,{wide:true});
  const root = body.querySelector("#islandHub");
  root.onclick = e => {
    const button = e.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.tab) showIsland(button.dataset.tab);
    if (button.id === "crewRoom") showRoom(()=>showIsland());
    if (button.id === "expeditionHub") expedition(()=>showIsland());
    if (button.id === "editIsland") expedition(()=>showIsland(),"decor");
    if (button.id === "chooseSkin") showSkins(()=>showIsland("tank"));
    if (button.id === "pickFish") pickFish();
    if (button.dataset.edit) saveAction(button,root,tab);
  };
  if (tab === "friends") showFriends(root.querySelector(".island-content"));
  body.scrollTop = top;
}

let previousDay;
export function refreshIsland() {
  const today = bangkokDay(Date.now());
  const button = document.getElementById("islandButton");
  const ready = String(game.island.lastDay < today);
  if (button.dataset.ready !== ready) button.dataset.ready = ready;
  const tab = document.getElementById("islandHub")?.dataset.current;
  if (today !== previousDay && tab && tab !== "friends" && document.getElementById("clubDialog").open)
    showIsland(tab);
  previousDay = today;
}
