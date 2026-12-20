// Cosmetic island progress travels with a save. Friend relationships and
// verified season results stay on the ranking server.
import { fishStatuses } from "./fish-rules.js";
import { speciesByName } from "./locations.js";
import { hasCaught } from "./journal.js";

export const bangkokDay = now => Math.floor((now + 7 * 3600000) / 86400000);
export const buildings = [
  {id:"house", name:"บ้านพัก", prices:[1500,12000], stages:["กระท่อม","บ้านริมทะเล","วิลล่าชาวประมง"]},
  {id:"pier", name:"ท่าเรือ", prices:[800,8000], stages:["แพไม้","ท่าไม้สัก","ท่าเรือประดับไฟ"]},
  {id:"garden", name:"สวน", prices:[500,5000], stages:["ต้นปาล์ม","สวนดอกไม้","สวนประภาคาร"]}
];
export const themes = [
  {id:"reef", name:"แนวปะการัง", price:0},
  {id:"kelp", name:"ป่าสาหร่าย", price:750},
  {id:"ruins", name:"นครใต้น้ำ", price:4500},
  {id:"moon", name:"จันทร์กระจ่าง", days:7},
  {id:"aurora", name:"แสงเหนือ", days:30},
  {id:"treasure", name:"ขุมทรัพย์โจรสลัด", price:25000}
];
export const tankLimit = 6;
export const voyages = [
  {id:"first10", goal:10, gold:1000},
  {id:"log50", goal:50, gold:7500},
  {id:"log100", goal:100, gold:25000},
  {id:"log250", goal:250, gold:150000},
  {id:"log400", goal:400, gold:750000},
  {id:"log500", goal:500, gold:2000000},
  {id:"log597", goal:597, gold:6000000},
  {id:"haul500", catches:true, goal:500, gold:50000},
  {id:"haul2000", catches:true, goal:2000, gold:500000},
  {id:"haul5000", catches:true, goal:5000, gold:2500000},
  {id:"haul10000", catches:true, goal:10000, gold:5000000}
];
export function voyageProgress(state) {
  const found = Object.keys(state.museum).filter(name => hasCaught(state.museum,name)).length;
  return voyages.map(v => ({...v, count:v.catches ? state.totalCasts.value : found,
    paid:state.island.claimed.includes(v.id)}));
}

const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const list = raw => Array.isArray(raw) ? raw : [];
// Whitelist only display fields, both at the origin and on the Worker.
export function islandView(raw) {
  const levels = Object.fromEntries(buildings.map(b =>
    [b.id,Math.min(count(raw?.levels?.[b.id]),b.prices.length)]));
  const tank = [...new Set(list(raw?.tank).filter(name => speciesByName.has(name)))].slice(0,tankLimit);
  const theme = themes.find(t => t.id === raw?.theme)?.id || "reef";
  const statuses = Object.fromEntries(tank.flatMap(name => {
    const status = raw?.statuses?.[name];
    return fishStatuses.some(([label]) => label === status) ? [[name,status]] : [];
  }));
  const decor = decorations(raw?.decor);
  return {levels,tank,theme,statuses,...(decor.length ? {decor} : {})};
}
export function tankView({island,museum}) {
  const statuses = Object.fromEntries(island.tank.map(name => [name,museum[name]?.bestStatus]));
  return islandView({...island,statuses});
}
export function readIsland(raw,museum) {
  const {levels,tank,theme} = islandView(raw);
  const view = {levels,tank,theme,decor:decorations(raw?.decor)};
  view.tank = view.tank.filter(name => hasCaught(museum,name));
  const lastDay = count(raw?.lastDay);
  const streak = lastDay ? count(raw?.streak) : 0;
  const best = Math.max(streak,count(raw?.best));
  const owned = [...new Set(["reef",...list(raw?.owned).filter(id =>
    themes.some(t => t.id === id && (!t.days || best >= t.days))),
    ...themes.filter(t => t.days && best >= t.days).map(t => t.id)])];
  if (!owned.includes(view.theme)) view.theme = "reef";
  return {...view,owned,lastDay,streak,best,feedDay:count(raw?.feedDay),feeds:count(raw?.feeds),
    claimed:[...new Set(list(raw?.claimed).filter(id => voyages.some(v => v.id === id)))]};
}
export function dayPrize(day) {
  return day === 30 ? 30000 : day % 7 === 0 ? 3500 : 250 + 50 * (day-1);
}
export function checkInInfo(island,now) {
  const today = bangkokDay(now);
  const available = today > island.lastDay;
  const streak = today > island.lastDay+1 ? 0 : island.streak;
  const day = ((streak + Number(available) - 1) % 30) + 1;
  return {today,available,streak,day,gold:dayPrize(day)};
}
// Called only inside changeSave. Absolute actions make a repeated click or
// stale second tab harmless, even if a different tab just claimed or bought.
export function editIsland(state,now,action,id,value) {
  const s = state.island;
  switch (action) {
    case "daily": {
      const {today,available,streak,gold} = checkInInfo(s,now);
      if (!available) return false;
      s.lastDay = today;
      s.streak = streak+1;
      s.best = Math.max(s.best,s.streak);
      for (const t of themes)
        if (t.days && t.days <= s.best && !s.owned.includes(t.id)) s.owned.push(t.id);
      state.money += gold;
      return true;
    }
    case "voyage": {
      const v = voyageProgress(state).find(v => v.id === id);
      if (!v || v.paid || v.count < v.goal) return false;
      s.claimed.push(id);
      state.money += v.gold;
      return true;
    }
    case "upgrade": {
      const b = buildings.find(b => b.id === id);
      if (!b || s.levels[id] !== value || value >= b.prices.length || state.money < b.prices[value]) return false;
      state.money -= b.prices[value];
      s.levels[id]++;
      return true;
    }
    case "theme": {
      const t = themes.find(t => t.id === id);
      if (!t || s.theme === id) return false;
      if (!s.owned.includes(id)) {
        if (t.days || state.money < t.price) return false;
        state.money -= t.price;
        s.owned.push(id);
      }
      s.theme = id;
      return true;
    }
    case "add":
      if (!speciesByName.has(id) || !hasCaught(state.museum,id) || s.tank.includes(id) || s.tank.length >= tankLimit) return false;
      s.tank.push(id);
      return true;
    case "remove":
      if (!s.tank.includes(id)) return false;
      s.tank = s.tank.filter(name => name !== id);
      return true;
    case "feed":
      if (!s.tank.length || s.feedDay >= bangkokDay(now)) return false;
      s.feedDay = bangkokDay(now);
      s.feeds++;
      return true;
    default: return false;
  }
}

export const decorationNames = {palm:"ต้นปาล์ม",hut:"บ้าน",bridge:"สะพาน",lamp:"โคมไฟ",flowers:"ดอกไม้"};
export function decorations(raw) {
  return list(raw).filter(d => d && Object.hasOwn(decorationNames,d.type)
    && typeof d.type === "string" && Number.isInteger(d.x) && d.x>=24 && d.x<=576
    && Number.isInteger(d.y) && d.y>=95 && d.y<=217)
    .slice(0,24).map(({type,x,y})=>({type,x,y}));
}
