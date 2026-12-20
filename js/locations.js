import { riftWater, riftSpecies, weightRiftPool } from "./rift.js";
import { fishData, expeditionFish, legacyRarityCounts } from "./fish-data.js";
import { rods, lures, rodRarityWeight, gearSet } from "./equipment.js";
import { boostBonus } from "./items.js";
import { retiredFish } from "./retired-fish.js";
import { fishStatuses, WEIGHT_VERSION } from "./fish-rules.js";

export const locationList = [
  { id: "river", name: "ลำธาร", habitat: "น้ำจืด", icon: "tree" },
  { id: "sea", name: "ทะเล", habitat: "น้ำเค็ม", icon: "water" },
  { id: "lava", name: "ลาวา", habitat: "ปล่องภูเขาไฟ", icon: "sun" },
  { id: "candyland", name: "แดนขนมหวาน", habitat: "สายน้ำแฟนตาซี", icon: "stars" },
  { id: "deepsea", name: "ทะเลลึก", habitat: "มหาสมุทร", icon: "droplet" },
  { id: "ancientsea", name: "ทะเลโบราณ", habitat: "ซากอารยธรรม", icon: "compass" },
  { id: "bonerealm", name: "แดนกระดูก", habitat: "บึงโบราณ", icon: "moon-stars" },
  { id: "skyrealm", name: "ดินแดนเหนือเมฆ", habitat: "เกาะลอยฟ้า", icon: "sun" },
  { id: "toxicmarsh", name: "บึงพิษ", habitat: "พื้นที่ชุ่มน้ำ", icon: "droplet" },
  { id: "frostlake", name: "ทะเลสาบน้ำแข็ง", habitat: "น้ำจืดขั้วโลก", icon: "water" },
  { id: "mooncrater", name: "หลุมอุกกาบาตบนดวงจันทร์", habitat: "แอ่งบนดวงจันทร์", icon: "moon-stars" },
  { id: "clocktower", name: "หอนาฬิกาโบราณ", habitat: "คลองจักรกล", icon: "clock" },
  { id: "dreamgrove", name: "ป่าความฝัน", habitat: "ธาราเวทมนตร์", icon: "stars" },
];

export const rarities = {
  common: "ธรรมดา", rare: "หายาก", epic: "มหากาพย์", legendary: "ตำนาน",
  mythical: "เทพนิยาย", secret: "ลึกลับ", cosmic: "จักรวาล"
};
export const rarityKeys = Object.keys(rarities);
export const speciesByName = new Map();
for (const [location, fish] of Object.entries(fishData)) {
  for (const species of fish) {
    if (!speciesByName.has(species.name)) speciesByName.set(species.name, { ...species, location });
  }
}
for (const fish of riftSpecies) speciesByName.set(fish.name, fish);
export const retiredSpeciesByName = new Map(retiredFish.map(fish => [fish.name, fish]));
export function waterById(id) {
  if (id === riftWater.id) return riftWater;
  return locationList.find(water => water.id === id) || locationList[0];
}
export function fishAt(id) {
  return id === riftWater.id ? riftSpecies : fishData[id] || fishData.river;
}
// Keep the draw table in its original order. Newly added quest species
// belong with their peers in the field guide, regardless of release date.
export function compareGuideFish(a, b) {
  return rarityKeys.indexOf(a.rarity) - rarityKeys.indexOf(b.rarity)
    || a.maxWeight - b.maxWeight || a.minWeight - b.minWeight;
}
export function sceneUrl(id) {
  return new URL("../assets/scenes/" + waterById(id).id + ".webp", import.meta.url).href;
}

const baseRates = [40.9, 35.19, 15.9, 5, 2.9, 0.1, 0.01];
// Relative weights, NOT percentages. Each successive tier has a
// nondecreasing likelihood ratio by rarity (also for clocktower).
export const buffRates = Object.freeze([
  Object.freeze([35.8, 34.59, 18.91, 7, 5, 0.4, 0.04]),
  Object.freeze([34, 33, 18.91, 8, 6, 0.95, 0.095]),
  Object.freeze([0, 33, 24.91, 13, 10, 2.5, 0.5])
]);

// All clients use the same UTC half-hour slots, irrespective of time zone.
// Client time can be manipulated and future buffs predicted: not anti-cheat.
export const BUFF_ROUND_MS = 30 * 60 * 1000;
export const BUFF_ACTIVE_MS = BUFF_ROUND_MS / 2;
export function buffTierForRound(round) {
  // Avalanche the two 32-bit halves of the integer slot into a uniform ticket.
  let hash = (round >>> 0) ^ Math.imul(Math.floor(round / 4294967296), 0x9e3779b1) ^ 0x85ebca6b;
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  const roll = ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  return roll < 0.9 ? 1 : roll < 0.999 ? 2 : 3;
}
export function simulationBuff(location, level) {
  return level >= 1 && level <= buffRates.length
    ? { water: waterById(location), level, rates: buffRates[level - 1] } : null;
}
export function buffSchedule(now = Date.now()) {
  const timestamp = Number(now);
  const round = Math.floor(timestamp / BUFF_ROUND_MS);
  const start = round * BUFF_ROUND_MS;
  const active = timestamp < start + BUFF_ACTIVE_MS;
  const slot = active ? round : round + 1;
  const water = locationList[((slot % locationList.length) + locationList.length) % locationList.length];
  const level = buffTierForRound(slot);
  const endsAt = start + (active ? BUFF_ACTIVE_MS : BUFF_ROUND_MS);
  return { water, level, rates: buffRates[level - 1], round: slot, active,
    endsAt, seconds: Math.max(0, Math.ceil((endsAt - timestamp) / 1000)) };
}
export function activeBuff(now = Date.now()) {
  const state = buffSchedule(now);
  return state.active ? state : null;
}

// Rescale within each tier to preserve its original aggregate weight for every buff.
const rarityCounts = Object.fromEntries(locationList.map(({id}) => [id, Object.fromEntries(
  rarityKeys.map(rarity => [rarity, fishAt(id).filter(f => f.rarity === rarity).length])
)]));
export function speciesRollWeight(location, rarity, rates = baseRates) {
  const id = Object.hasOwn(fishData, location) ? location : "river";
  const rate = rates === baseRates && id === "clocktower" && rarity === "epic"
    ? 13.9 : rates[rarityKeys.indexOf(rarity)];
  return rate * legacyRarityCounts[id][rarity] / rarityCounts[id][rarity];
}

// The original weight draw accepted a base weight w with probability
// 1 - min(0.1, w/9999). Integrate that density so a partly eligible
// interval keeps exactly its probability mass, even at the 10% breakpoint.
const weightScale = 9999;
const breakpoint = weightScale * 0.1;
const breakMass = breakpoint * 0.95;
function weightMass(w) {
  return w <= breakpoint ? w * (1 - w / (2 * weightScale)) : breakMass + (w - breakpoint) * 0.9;
}
function weightAtMass(mass) {
  return mass <= breakMass ? 2 * mass / (1 + Math.sqrt(1 - 2 * mass / weightScale))
    : breakpoint + (mass - breakMass) / 0.9;
}

// Weight each species/status pair by the part of its natural range the rod can
// actually land. Fixed-weight species carry their full probability if eligible.
const poolCache = new Map();
const MAX_CACHED_POOLS = 64;
export function fishingPool(location, rod, lure, buff = activeBuff(), boosts = []) {
  const inRift = location === riftWater.id;
  const luck = rod.luck + lure.luck + boostBonus(boosts, "luck");
  const draws = (lure.id === "giant" ? lure.bonus : 1) + boostBonus(boosts, "weight");
  const attraction = gearSet(rod, lure)?.attraction ?? (lure.id === "shrimp" ? lure.bonus : 1);
  const rates = !inRift && buff?.water.id === location ? buff.rates : baseRates;
  const level = rates === baseRates ? 0 : buffRates.indexOf(rates) + 1;
  // Cache canonical equipment only; callers can still supply custom test gear/rates.
  const key = (rates === baseRates || level > 0) && rods.includes(rod) && lures.includes(lure)
    ? [location, rod.id, lure.id, level, luck, draws].join("/") : null;
  if (key && poolCache.has(key)) {
    const cached = poolCache.get(key);
    poolCache.delete(key);
    poolCache.set(key, cached);
    return cached;
  }
  const pairs = [];
  let total = 0;
  for (const fish of fishAt(location)) {
    const tier = rarityKeys.indexOf(fish.rarity);
    let chance = (inRift ? 1 : speciesRollWeight(location, fish.rarity, rates))
      * (1 + luck / 100 * tier / (rarityKeys.length - 1))
      * rodRarityWeight(rod, tier);
    if (attraction > 1 && expeditionFish.includes(fish)) chance *= attraction;
    if (lure.id === "eclipse" && tier >= rarityKeys.indexOf("secret")) chance *= lure.bonus;
    if (!chance) continue;
    const naturalMass = weightMass(fish.maxWeight) - weightMass(fish.minWeight);
    for (const [status, multiplier, rate] of fishStatuses) {
      const low = Math.max(fish.minWeight, rod.min / multiplier);
      const high = Math.min(fish.maxWeight, rod.max / multiplier);
      if (high < low || (high === low && naturalMass > 0)) continue;
      const startMass = weightMass(low), mass = weightMass(high) - startMass;
      const share = naturalMass > 0 ? mass / naturalMass : 1;
      const statusBonus = lure.id === "mutant" && status !== "ธรรมดา" ? lure.bonus : 1;
      const riftLuck = inRift && status !== "ธรรมดา" ? 1 + luck / 1000 : 1;
      total += chance * rate * share * statusBonus * riftLuck;
      pairs.push({ fish, status, multiplier, startMass, mass, cumulative: total });
    }
  }
  let pool = { location, pairs, total, draws };
  if (inRift) pool = weightRiftPool(pool);
  if (key) {
    poolCache.set(key, pool);
    if (poolCache.size > MAX_CACHED_POOLS) poolCache.delete(poolCache.keys().next().value);
  }
  return pool;
}
// Use precisely the same eligible species/status mass as drawFish().
export function fishingOdds(pool) {
  const masses = Object.fromEntries(rarityKeys.map(key => [key, 0]));
  let previous = 0;
  for (const pair of pool.pairs) {
    masses[pair.fish.rarity] += pair.cumulative - previous;
    previous = pair.cumulative;
  }
  return Object.fromEntries(rarityKeys.map(key => [key, pool.total ? masses[key] / pool.total : 0]));
}
// Largest-remainder display: nonempty pools sum to exactly 100.0000%.
export function displayOdds(pool, digits = 4) {
  const odds = fishingOdds(pool);
  const units = 100 * 10 ** digits;
  const rows = rarityKeys.map((key, index) => {
    const raw = odds[key] * units;
    return { key, index, possible: odds[key] > 0, value: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  if (pool.total) {
    const remaining = units - rows.reduce((sum, row) => sum + row.value, 0);
    const ordered = [...rows].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (let n = 0; n < remaining; n++) ordered[n % ordered.length].value++;
  }
  return rows.map(({key, possible, value}) => ({ key, possible, percent: (value / 10 ** digits).toFixed(digits) }));
}
export function drawFish(pool, random = Math.random) {
  if (!pool.pairs.length || !(pool.total > 0)) return null;
  const ticket = random() * pool.total;
  // Binary search the cumulative probability mass.
  let lo = 0, hi = pool.pairs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ticket < pool.pairs[mid].cumulative) hi = mid;
    else lo = mid + 1;
  }
  const pair = pool.pairs[lo];
  const { fish, status, multiplier, startMass, mass } = pair;
  let quantile = random();
  for (let i = 1; i < pool.draws; i++) quantile = Math.max(quantile, random());
  const base = weightAtMass(startMass + quantile * mass);
  return { name: fish.name, rarity: fish.rarity, location: pool.location, status,
    weightVersion: WEIGHT_VERSION,
    weight: Number((multiplier === 1 ? base : base * multiplier).toFixed(2)),
    // Legacy field required for saved rift receipts and retry validation.
    barSpeed: 200 + Math.min(fish.maxWeight * 0.5, 500) };
}
export function rollFish(location, rod = rods[0], lure = lures[0]) {
  return drawFish(fishingPool(location, rod, lure));
}
