// Side catches live in their own album. They never change the main pool,
// tournament proof, first-discovery ledger or paid Forbidden Sea attempts.
import { locationList, fishAt } from "./locations.js";
import { riftWater } from "./rift.js";
import { fishStatuses } from "./fish-rules.js";
import { bangkokDay } from "./island.js";

export const forgePrice = level => ({gold:250 * (level+1)**2, ore:level+1});
export const boats = [
  {name:"เรือพาย", gold:1200, ore:0, water:"อ่าวปะการัง", fish:"ปลาม้าน้ำปะการัง", color:"#ff9066"},
  {name:"เรือใบ", gold:6000, ore:4, water:"ทะเลหมอก", fish:"ปลากระเบนหมอก", color:"#81ebd1"},
  {name:"เรือสำเภา", gold:18000, ore:10, water:"ร่องลึกดารา", fish:"ปลาวาฬดารา", color:"#c5a9ff"}
];
export const festivals = [
  {name:"สงกรานต์", fish:"ปลาขันเงิน", start:410, end:417, color:"#52e8ff"},
  {name:"ฮาโลวีน", fish:"ปลาฟักทอง", start:1025, end:1031, color:"#ff953a"},
  {name:"คริสต์มาส", fish:"ปลาซานต้า", start:1220, end:1226, color:"#ff5252"}
];
export function festivalAt(now) {
  const thai = new Date(now + 7*3600000);
  const day = (thai.getUTCMonth()+1)*100 + thai.getUTCDate();
  return festivals.findIndex(f => f.start <= day && day <= f.end);
}
// Move name, battle pattern and multipliers for rise, shock and endurance.
const attacks = {
  river:["น้ำป่าซัด","dash",1.18,1,1],
  sea:["วังวนยักษ์","power",1,1.18,1],
  lava:["ไอลาวาลวง","feint",1,1,1.24],
  candyland:["พายุสายไหม","boss",1.12,1.08,1.08],
  deepsea:["แรงดันร่องลึก","power",1.24,.88,1.08],
  ancientsea:["กระแสน้ำย้อน","feint",.95,1.25,1.1],
  bonerealm:["เขี้ยวกระดูก","dash",1.03,1.24,1.07],
  skyrealm:["อัสนีบาต","dash",1.26,1.08,.98],
  toxicmarsh:["พิษพรางตัว","feint",1.21,1.05,1.04],
  frostlake:["ผนึกน้ำแข็ง","power",.96,1.09,1.22],
  mooncrater:["แรงดึงจันทรา","boss",1.16,1.12,1],
  clocktower:["หยุดเวลา","feint",1.06,1.12,1.15],
  dreamgrove:["ฝันซ้อนฝัน","boss",1,1.26,1.12],
  rift:["ผนึกห้วงสมุทร","boss",1.15,1.18,1.16]
};
export const guardians = [...locationList,riftWater].map(({id,name},i) => {
  const [move,style,rise,shock,endurance] = attacks[id];
  const fish = fishAt(id).find(f => f.rarity === "cosmic") || fishAt(id).at(-1);
  return {id,name,fish:{...fish,location:id},move,style,rise,shock,endurance,
    gold:1500+i*500, goal:id===riftWater.id ? 5 : 3+i};
});
export function guardianCount(museum,boss) {
  return fishAt(boss.id).reduce((n,f) => n+(museum[f.name]?.count || 0),0);
}
const count = x => Number.isSafeInteger(x) && x>0 ? x : 0;
const subset = (input,allowed) => [...new Set(Array.isArray(input) ? input.filter(key=>allowed.includes(key)) : [])];
export function readVoyage(raw) {
  const v = raw || {};
  return {
    matches:Object.fromEntries(Object.entries(v.matches || {}).filter(([key,end])=>/^[A-F0-9]{8}\/[0-9]+$/.test(key) && count(end))),
    boat:Math.min(count(v.boat),boats.length), ore:count(v.ore), chests:count(v.chests),
    opened:count(v.opened), coral:v.coral === true, glow:v.coral === true && v.glow === true,
    guardians:subset(v.guardians,guardians.map(b=>b.id)),
    log:subset(v.log,[...boats,...festivals].map(f=>f.fish)),
    lastTrip:count(v.lastTrip), trips:count(v.trips),
    outfit:Math.min(count(v.outfit),3), hair:Math.min(count(v.hair),2)
  };
}
export function findChest(state,random = Math.random) {
  if (random() >= .15) return false;
  state.voyage.chests++;
  return true;
}
export function buyUpgrade(state,kind,id,level) {
  const v = state.voyage, t = state.tackle;
  const rod = kind === "rod";
  if (rod) {
    if (!t.ownedRods.includes(id) || (t.forge[id] || 0) !== level || level >= 10) return false;
  } else if (kind !== "boat" || v.boat !== level || !boats[level]) return false;
  const {gold,ore} = rod ? forgePrice(level) : boats[level];
  if (state.money < gold || v.ore < ore) return false;
  state.money -= gold;
  v.ore -= ore;
  if (rod) t.forge[id] = level+1;
  else v.boat++;
  return true;
}
export function openChest(state,opened,random = Math.random) {
  const v = state.voyage;
  if (v.chests < 1 || v.opened !== opened) return null;
  v.chests--;
  v.opened++;
  const ore = 1 + Math.floor(random()*3);
  const gold = 100 + Math.floor(random()*401);
  const skin = !v.coral && (random() < .05 || v.opened >= 20);
  if (skin) v.coral = v.glow = true;
  v.ore += ore;
  state.money += gold;
  return {gold,ore,skin};
}
export function challenge(state,kind,index,now) {
  const v = state.voyage;
  if (kind === "practice") return {name:"ฝึกเย่อปลา",style:"dash"};
  if (kind === "boss") {
    const boss = guardians[index];
    if (!boss || guardianCount(state.museum,boss)<boss.goal) return null;
    return {...boss,name:boss.fish.name,won:v.guardians.includes(boss.id)};
  }
  if (kind === "trip" && index >= 0 && index < v.boat) return boats[index];
  if (kind === "event" && index >= 0 && index === festivalAt(now)) return festivals[index];
  return null;
}
export function completeChallenge(state,kind,index,now) {
  const target = challenge(state,kind,index,now);
  if (!target || kind === "practice") return "";
  const v = state.voyage;
  if (kind === "boss") {
    if (target.won) return "ชนะอีกครั้ง · รับรางวัลบอสไปแล้ว";
    v.guardians.push(target.id);
    v.chests += 2;
    state.money += target.gold;
    return "ชนะบอส · +2 กล่อง · +"+target.gold+" G";
  }
  const first = !v.log.includes(target.fish);
  if (first) v.log.push(target.fish);
  const day = bangkokDay(now);
  if (day > v.lastTrip) { v.lastTrip = day; v.trips = 0; }
  const daily = day === v.lastTrip && v.trips < v.boat && kind === "trip";
  if (daily) v.trips++;
  const boxes = (first ? 2 : 0) + Number(daily);
  v.chests += boxes;
  return target.fish + (first ? " · ค้นพบครั้งแรก" : " · จับสำเร็จ") + (boxes ? " · +"+boxes+" กล่อง" : "");
}

export function rememberFinish(entry,status) {
  if (!entry) return;
  const all = fishStatuses.map(([s])=>s);
  const known = subset(entry.finishes,all);
  entry.finishes = all.filter(s => s === status || s === entry.bestStatus || known.includes(s));
  if (entry.finishes.length) entry.bestStatus = entry.finishes.at(-1);
}
export function payAlbum(state,entry) {
  if (entry.finishedAlbum || entry.finishes.length !== fishStatuses.length) return false;
  entry.finishedAlbum = true;
  state.money += 25000;
  state.voyage.chests += 3;
  return true;
}

// Retain receipts until the server stops serving the corresponding result.
// Retrying after a dropped answer is safe, including across local tabs.
export function claimRound(state,reward) {
  const {round,now,expires,chests,gold} = reward;
  if (typeof round !== "string" || !Number.isSafeInteger(now) || !Number.isSafeInteger(expires)
      || expires<=now || !Number.isInteger(chests) || chests<1 || chests>3
      || !Number.isSafeInteger(gold) || gold<=0) return false;
  const v = state.voyage;
  if (Object.hasOwn(v.matches,round)) return false;
  for (const [key,end] of Object.entries(v.matches)) if (end<=now) delete v.matches[key];
  v.matches[round] = expires;
  v.chests += chests;
  state.money += gold;
  return true;
}
