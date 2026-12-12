import { expeditionFish } from "./fish-data.js";

export const POTION_MINUTES = 5;
export const POTION_MS = POTION_MINUTES * 60_000;
export const potions = [
  { id:"money", name:"บูสต์เงิน", price:1000, bonus:25, effect:"ราคาขายปลา +25%", detail:"คุ้มทุนเมื่อปลาที่ตกได้มีราคาปกติรวม 4,000 G" },
  { id:"xp", name:"บูสต์ประสบการณ์", price:1250, bonus:50, effect:"XP จากการจับ +50%", detail:"เพิ่มประสบการณ์เมื่อจับปลาได้ ไม่รวม XP ภารกิจ" },
  { id:"weight", name:"บูสต์น้ำหนัก", price:1750, bonus:1, effect:"สุ่มน้ำหนักเพิ่ม 1 ครั้ง", detail:"เลือกน้ำหนักมากสุดในช่วงที่เบ็ดรับได้ ใช้คู่เหยื่อล่อยักษ์ได้" },
  { id:"luck", name:"บูสต์โชค", price:2500, bonus:60, effect:"โชค +60%", detail:"เพิ่มโอกาสได้ปลาระดับสูง ในห้วงสมุทรจะเพิ่มโอกาสได้สถานะพิเศษ" }
];
export const expeditionRewards = [
  { goal:1, items:{ money:1, xp:1 } },
  { goal:3, items:{ weight:2, luck:2 } },
  { goal:6, money:125000 }
];
export const discoveries = museum => expeditionFish.filter(fish => museum[fish.name]?.count > 0).length;

// Item stacks are independent of fish storage and equipped gear. Preserve
// future material IDs while only recognised potions can affect a cast.
const validCount = value => Number.isSafeInteger(value) && value > 0;
export function readBag(raw, now = Date.now()) {
  const stacks = raw?.items;
  const items = stacks && typeof stacks === "object" && !Array.isArray(stacks)
    ? Object.fromEntries(Object.entries(stacks).filter(([id,n]) => /^[a-z][a-z0-9_-]*$/.test(id) && validCount(n)))
    : {};
  const expiresAt = {};
  for (const {id} of potions) {
    const end = raw?.expiresAt?.[id];
    if (validCount(end) && end > now) expiresAt[id] = end;
  }
  const claimed = expeditionRewards.map(r => r.goal).filter(goal => Array.isArray(raw?.claimed) && raw.claimed.includes(goal));
  return { items, expiresAt, claimed };
}
export function activeBoosts(bag, now = Date.now()) {
  return potions.filter(p => bag.expiresAt[p.id] > now).map(p => p.id);
}
export function timeLeft(end, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil(((end || 0) - now) / 1000));
  const digits = n => String(n).padStart(2, "0");
  return (seconds >= 3600 ? Math.floor(seconds/3600) + ":" : "") +
    digits(Math.floor(seconds/60) % 60) + ":" + digits(seconds % 60);
}
export function boostBonus(ids, id) {
  return Array.isArray(ids) && ids.includes(id) ? potions.find(p => p.id === id).bonus : 0;
}
