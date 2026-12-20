import { maxCatchWeightByStatus as maxWeight } from "./fish-rules.js";
import { potions } from "./items.js";

// Rod rarity follows purchase progression and stays independent of cosmetic tiers.
const rodRarity = {
  bamboo:"common", jade:"common", fiber:"rare", carbon:"rare",
  phoenix:"epic", titanium:"epic", dragon:"legendary", hunter:"legendary",
  abyss:"mythical", titan:"mythical", celestial:"secret", leviathan:"secret",
  cosmic:"cosmic", sovereign:"cosmic"
};

// Luck is a bonus to the draw weights. Kilograms are measured after fish status.
function rod(id, name, min, max, luck, price, color, tipY = 0.1, baitCost = 1) {
  return { id, name, rarity:rodRarity[id], min, max, luck, price, color, tipY, baitCost };
}
export const rods = [
  rod("bamboo", "ไม้ไผ่", 0, 100, 0, 0, "#d5aa60", 0.06),
  rod("fiber", "ไฟเบอร์", 0, 400, 5, 10000, "#ede1b4", 0.06),
  rod("carbon", "คาร์บอน", 0, 1000, 10, 45000, "#489389", 0.06),
  rod("titanium", "ไทเทเนียม", 0, 3000, 20, 200000, "#a5c6d5", 0.06),
  // Endgame rods follow the maximum active species weight at successive statuses.
  rod("dragon", "ดราก้อน", 0, maxWeight["ธรรมดา"], 100, 800000, "#e78154", 0.13),
  rod("abyss", "อบิส", 0, maxWeight["มรกต"], 250, 3600000, "#559fc8", 0.17),
  rod("celestial", "เซเลสเชียล", 0, maxWeight["คริสตัล"], 500, 15000000, "#ffdb85", 0.13),
  rod("cosmic", "คอสมิก", 0, maxWeight["สายรุ้ง"], 1000, 60000000, "#bc94f3"),
  rod("hunter", "Hunter", 20, 1000, 10, 800000, "#a0ae68", 0.1, 2),
  // Specialist rods trade maximum, rare-fish odds and bait efficiency for a guaranteed minimum.
  rod("titan", "Titan", 100, 3000, 20, 3600000, "#d29163", 0.13, 3),
  rod("leviathan", "Leviathan", 300, maxWeight["ธรรมดา"], 30, 15000000, "#59c0b9", 0.16, 4),
  rod("sovereign", "Sovereign", 600, maxWeight["มรกต"], 40, 60000000, "#caa2d9", 0.1, 5),
  rod("jade", "วารีหยก", 0, 220, 2, 3500, "#40d3b9", 0.11),
  rod("phoenix", "ฟีนิกซ์", 0, 1900, 15, 110000, "#ff8354", 0.12)
];
// Percentage bonuses bundled with each rod, including its fitted reel.
// Specialised rods favour lifting power over shock absorption.
const battleStats = {
  //          power, flex, strength, reel
  bamboo:       [0,  0,  0,  0],
  fiber:        [3,  7,  4,  3],
  carbon:       [6, 10,  7,  6],
  titanium:     [9, 12, 12,  8],
  dragon:      [12, 14, 16, 10],
  abyss:       [15, 18, 20, 12],
  celestial:   [18, 21, 24, 14],
  cosmic:      [21, 25, 28, 16],
  hunter:      [10,  5,  8,  6],
  titan:       [14,  8, 14,  8],
  leviathan:   [18, 11, 19, 10],
  sovereign:   [23, 14, 24, 12],
  jade:         [1, 12,  8,  6],
  phoenix:     [17,  6,  9,  8]
};
// A single reusable attachment travels with the player across rod changes.
export const mods = [
  { id:"standard", name:"มาตรฐาน", price:0, effect:"ไม่มีโบนัส" },
  { id:"cushion", name:"สายถนอมปลา", price:2500, effect:"ลดการเสียเลือด 30%", protection:30 },
  { id:"guide", name:"ไกด์นำสาย", price:4500, effect:"ขยายแถบเขียว 5%", green:.05 },
  { id:"winch", name:"รอกกำลัง", price:8500, effect:"พลังดึง +10%", power:10 },
  { id:"tide", name:"นาฬิกาคลื่น", price:12000, effect:"สวนกลับ +0.08 วิ", counter:.08 },
  { id:"shell", name:"เกราะหอยคราม", price:24000, effect:"ความทนสาย +12%", strength:12 },
  { id:"feather", name:"ขนนกวารี", price:55000, effect:"ยืดหยุ่น +5%", flex:5 },
  { id:"bearing", name:"ลูกปืนสุริยัน", price:95000, effect:"ความไวรอก +6%", reel:6 },
  { id:"pearl", name:"สายไข่มุก", price:150000, effect:"ลดการเสียเลือด 34%", protection:34, upgradeOf:"cushion" },
  { id:"chrono", name:"นาฬิกาดารา", price:225000, effect:"สวนกลับ +0.10 วิ", counter:.10, upgradeOf:"tide" },
  { id:"prism", name:"ไกด์ดวงดาว", price:450000, effect:"ขยายแถบเขียว 6%", green:.06, upgradeOf:"guide" },
  { id:"solar", name:"รอกมังกรเพลิง", price:850000, effect:"พลังดึง +12%", power:12, upgradeOf:"winch" }
];
export const forgeLevel = n => Number.isInteger(n) && n >= 1 && n <= 10 ? n : 0;
export function rodStats(rod, mod) {
  const [power, baseFlex, strength, reel] = battleStats[rod.id];
  const flex = baseFlex + (mod?.flex || 0);
  return { power:power + 2*forgeLevel(rod.level) + (mod?.power || 0), flex, strength:strength + (mod?.strength || 0),
    reel:reel + (mod?.reel || 0),
    protection:1 - (1 - flex/100) * (1 - (mod?.protection || 0)/100) };
}

function lure(id, name, luck, price, effect = "", bonus = 0) {
  return { id, name, luck, price, effect, bonus };
}
export const lures = [
  lure("wood", "ทุ่นไม้", 0, 0),
  lure("silver", "เหยื่อเงิน", 10, 5000),
  lure("gold", "เหยื่อทอง", 25, 30000),
  lure("emerald", "เหยื่อมรกต", 40, 150000),
  lure("diamond", "เหยื่อเพชร", 60, 750000),
  lure("crystal", "เหยื่อคริสตัล", 85, 3000000),
  lure("rainbow", "เหยื่อสายรุ้ง", 120, 15000000),
  lure("cosmos", "เหยื่อจักรวาล", 200, 75000000),
  lure("giant", "เหยื่อล่อยักษ์", 0, 250000, "ลุ้นน้ำหนัก 2 ครั้ง ใช้ค่าที่สูงกว่า", 2),
  lure("mutant", "เหยื่อกลายพันธุ์", 0, 1250000, "เพิ่มน้ำหนักสุ่มสถานะพิเศษ ×2", 2),
  lure("eclipse", "เหยื่อจักรวาลลึกลับ", 0, 35000000, "เพิ่มน้ำหนักสุ่ม Secret / Cosmic ×3", 3),
  lure("swift", "เหยื่อความเร็ว", 0, 120000, "ลดเวลารอปลากินเบ็ด 35%", 0.35),
  lure("control", "เหยื่อควบคุม", 0, 200000, "ขยายช่วงแรงตึงสีเขียวอีก 6%", 0.06),
  lure("dragonfly", "เหยื่อแมลงปอ", 0, 1200, "เพิ่มเวลาสวนกลับ 0.16 วินาที", 0.16),
  lure("shrimp", "เหยื่อกุ้งเพลิง", 0, 3500, "ค่าน้ำหนักสุ่มปลาหกสายน้ำ ×3", 3)
];
export const gearSets = [
  { rod:"jade", lure:"dragonfly", featured:true, effect:"ขยายแถบเขียวอีก 4%", green:0.04 },
  { rod:"phoenix", lure:"shrimp", featured:true, effect:"ค่าน้ำหนักสุ่มปลาหกสายน้ำเป็น ×5", attraction:5 },
  { rod:"fiber", lure:"silver", effect:"ขยายแถบเขียวอีก 2%", green:0.02 },
  { rod:"titanium", lure:"control", effect:"เพิ่มเวลาสวนกลับ 0.1 วินาที", counter:0.10 }
];
export const gearSet = (rod, lure) => gearSets.find(set => set.rod === rod.id && set.lure === lure.id);
export const baitPacks = [
  { id: "pocket", name: "ซองพกพา", quantity: 10, price: 1000 },
  { id: "tin", name: "กระป๋องเหยื่อ", quantity: 100, price: 10000 },
  { id: "box", name: "ลังเสบียง", quantity: 1000, price: 95000 },
  { id: "supply", name: "ชุดเสบียงใหญ่", quantity: 10000, price: 900000 }
];
// Use the same progression in every picker and the shop. At the same
// weight limit, show the general rod before the minimum-weight specialist.
export const catalog = {
  rod: [...rods].sort((a,b) => a.max - b.max || a.min - b.min || a.luck - b.luck || a.price - b.price),
  lure: [...lures].sort((a,b) => Number(!!a.effect) - Number(!!b.effect) || a.luck - b.luck || a.price - b.price),
  mod: mods, bait: baitPacks, boost: potions
};
export const gearSlots = { rod:"ownedRods", lure:"ownedLures", mod:"ownedMods" };
export const CAST_BAIT = 1;
export const castBaitCost = rod => rod?.baitCost ?? CAST_BAIT;
// Fixed relative rarity weights (not absolute odds). A minimum-weight rod is
// designed for farming; its restricted pool must not trivialize rare collections.
export const specialistRarityWeights = Object.freeze([1, 1, 1, 1, 0.7, 0.025, 0.005]);
export const rodRarityWeight = (rod, tier) => rod.min > 0 ? specialistRarityWeights[tier] : 1;
export const RETRY_BAIT = 5;
export const STARTER_BAIT = 10;
export const BAIT_INTERVAL = 5 * 60 * 1000; // Level 1 and legacy saves.
export const MIN_BAIT_INTERVAL = 90 * 1000;
export const BAIT_MIN_INTERVAL_LEVEL = 30;
export const EMERGENCY_BAIT_INTERVAL = BAIT_INTERVAL;
export function baitRefillInterval(level) {
  const steps = Math.min(BAIT_MIN_INTERVAL_LEVEL - 1,
    Math.max(0, Math.floor(Number.isFinite(level) ? level : 1) - 1));
  // Spread 210 seconds of reduction across 29 level-ups; round to whole seconds.
  return BAIT_INTERVAL - 1000 * Math.floor(
    ((BAIT_INTERVAL - MIN_BAIT_INTERVAL) / 1000) * steps / (BAIT_MIN_INTERVAL_LEVEL - 1));
}
export const BAIT_PER_LEVEL = 2;
export const baitLimit = level => STARTER_BAIT + BAIT_PER_LEVEL * (Math.max(1, Math.floor(level)) - 1);
export const gearImage = (kind, id) => `./assets/tackle/${kind}-${id}.webp`;
export const skinLuck = { rare:2, epic:4, legendary:6, mythical:8, secret:10, cosmic:12 };
// Each seasonal cosmetic belongs to exactly one rod model, not a universal attachment.
export const skinRod = Object.freeze({
  rare:"fiber", epic:"titanium", legendary:"dragon",
  mythical:"abyss", secret:"celestial", cosmic:"cosmic"
});
export const skinArt = skin => "./assets/season/rod-" + skin.tier + ".webp";
export const skinTheme = season => ["คลื่นหยก","จันทร์น้ำเงิน","ปะการังอรุณ","ทะเลสนธยา"][((season % 4) + 4) % 4];
export const skinHue = season => ((season % 4 + 4) % 4) * 35;
export function equipped(tackle) {
  let rod = rods.find(item => item.id === tackle.rod);
  const level = forgeLevel(tackle.forge?.[rod?.id]);
  if (rod && level) rod = {...rod,level};
  const skin = tackle.skins?.find(s => s.key === tackle.skinByRod?.[rod?.id] && s.rodId === rod?.id && Object.hasOwn(skinLuck,s.tier));
  if (rod && skin) rod = { ...rod, luck:rod.luck + skinLuck[skin.tier], skin, tipY:0.05 };
  return { rod, lure:lures.find(item => item.id === tackle.lure),
    mod:mods.find(item => item.id === (tackle.mod ?? "standard")) };
}
// One shared price calculation for previews and the locked save transaction.
// Equipment already owned is never charged again, even when not equipped.
export function loadoutQuote(tackle, selection) {
  const gear = equipped({ ...selection, mod:selection.mod ?? tackle.mod });
  const missing = [];
  for (const [kind, owned] of Object.entries(gearSlots)) {
    const item = gear[kind];
    if (!item) return null;
    if (!tackle[owned].includes(item.id)) missing.push({kind, item});
  }
  return {...gear, missing, cost:missing.reduce((total, {item}) => total + item.price, 0)};
}
function ownedIds(items, ids) {
  return items.filter((item, index) => index === 0 || (Array.isArray(ids) && ids.includes(item.id))).map(item => item.id);
}
export function readTackle(raw = {}) {
  const ownedRods = ownedIds(rods, raw?.ownedRods);
  const ownedLures = ownedIds(lures, raw?.ownedLures);
  const ownedMods = ownedIds(mods, raw?.ownedMods);
  const skins = [...new Map((Array.isArray(raw?.skins) ? raw.skins : [])
    .filter(s => s && Object.hasOwn(skinRod,s.tier) && Number.isSafeInteger(s.season)
      && s.key === s.season + "/" + s.tier && (s.rodId === undefined || s.rodId === skinRod[s.tier]))
    .map(({key,tier,season}) => [key,{key,tier,season,rodId:skinRod[tier]}])).values()];
  const skinOwners = new Map(skins.map(s => [s.key,s.rodId]));
  return {
    ownedRods, ownedLures, ownedMods,
    forge:Object.fromEntries(ownedRods.map(id=>[id,forgeLevel(raw?.forge?.[id])])),
    skins,
    skinByRod: Object.fromEntries(Object.entries(raw?.skinByRod || {})
      .filter(([id,key]) => ownedRods.includes(id) && skinOwners.get(key) === id)),
    rod: ownedRods.includes(raw?.rod) ? raw.rod : ownedRods[0],
    mod: ownedMods.includes(raw?.mod) ? raw.mod : ownedMods[0],
    lure: ownedLures.includes(raw?.lure) ? raw.lure : ownedLures[0],
    bait: Number.isSafeInteger(raw?.bait) && raw.bait >= 0 ? raw.bait : STARTER_BAIT,
    nextBaitAt: Number.isFinite(raw?.nextBaitAt) ? raw.nextBaitAt : null,
    // Old saves used the fixed five-minute interval.
    baitIntervalMs: Number.isSafeInteger(raw?.baitIntervalMs) &&
      raw.baitIntervalMs >= MIN_BAIT_INTERVAL && raw.baitIntervalMs <= BAIT_INTERVAL
      ? raw.baitIntervalMs : BAIT_INTERVAL,
    lastEmergencyAt: Number.isFinite(raw?.lastEmergencyAt) ? raw.lastEmergencyAt : null
  };
}
// Only regeneration stops at the limit. A full bag stores no elapsed time.
export function settleBait(tackle, level, now) {
  const limit = baitLimit(level);
  const interval = baitRefillInterval(level);
  const previous = tackle.baitIntervalMs ?? BAIT_INTERVAL;
  tackle.baitIntervalMs = interval;
  if (tackle.bait >= limit) {
    tackle.nextBaitAt = null;
    return;
  }
  if (tackle.nextBaitAt === null || tackle.nextBaitAt > now + previous) {
    tackle.nextBaitAt = now + interval;
    return;
  }
  // Settle elapsed time at the saved rate before changing the interval.
  // This preserves offline earnings and avoids retroactive extra bait on upgrades.
  if (tackle.nextBaitAt <= now) {
    const due = 1 + Math.floor((now - tackle.nextBaitAt) / previous);
    tackle.bait = Math.min(limit, tackle.bait + due);
    if (tackle.bait === limit) {
      tackle.nextBaitAt = null;
      return;
    }
    tackle.nextBaitAt += due * previous;
  }
  // Keep the earned fraction of the current refill, even across multi-level-ups.
  if (previous !== interval) {
    tackle.nextBaitAt = now + Math.ceil((tackle.nextBaitAt - now) * interval / previous);
  }
}
export function canClaimBait(state, now = Date.now()) {
  const t = state.tackle;
  return t.bait === 0 && state.money < baitPacks[0].price
    && (t.lastEmergencyAt === null || now - t.lastEmergencyAt >= EMERGENCY_BAIT_INTERVAL);
}
