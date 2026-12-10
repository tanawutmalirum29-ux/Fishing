import { fishData, catalogLimits, legacyRarityCounts } from "./fish-data.js";
import { retiredFish } from "./retired-fish.js";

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
export const retiredSpeciesByName = new Map(retiredFish.map(fish => [fish.name, fish]));
export function waterById(id) {
  return locationList.find(water => water.id === id) || locationList[0];
}
export function fishAt(id) {
  return fishData[id] || fishData.river;
}
export function sceneUrl(id) {
  return new URL("../assets/scenes/" + waterById(id).id + ".webp", import.meta.url).href;
}

const baseRates = [40.9, 35.19, 15.9, 5, 2.9, 0.1, 0.01];
const buffRates = [
  [35.8, 34.59, 18.91, 7, 5, 0.5, 0.01],
  [34.9, 33.19, 16.9, 8, 5.9, 1.9, 0.1],
  [0, 33, 24.91, 13, 8, 5, 1]
];
const statuses = [
  ["ธรรมดา", 5, 80], ["ทอง", 10, 6], ["มรกต", 15, 5],
  ["เพชร", 20, 3.999], ["คริสตัล", 25, 1], ["สายรุ้ง", 50, 0.001]
];
export const hitsByRarity = { common: 2, rare: 3, epic: 4, legendary: 5, mythical: 6, secret: 8, cosmic: 9 };
export const CAST_COST = 300;
export const RETRY_COST = 1500;

let buffCycle = "";
let buffTier = 0;
export function activeBuff(now = new Date()) {
  const minute = now.getMinutes() + now.getHours() * 60;
  if (minute % 30 >= 15) return null;
  const cycle = Math.floor(minute / 30);
  const key = now.toDateString() + "/" + cycle;
  if (key !== buffCycle) {
    const roll = Math.random() * 100;
    buffTier = roll < 90 ? 0 : roll < 99.9 ? 1 : 2;
    buffCycle = key;
  }
  return { water: locationList[cycle % locationList.length], rates: buffRates[buffTier],
    seconds: (15 - minute % 30) * 60 - now.getSeconds() };
}

function weightedPick(items, weight) {
  let roll = Math.random() * items.reduce((sum, item) => sum + weight(item), 0);
  for (const item of items) {
    roll -= weight(item);
    if (roll < 0) return item;
  }
  return items[items.length - 1];
}

// Rescale within each tier to preserve its original aggregate weight for every buff.
export function speciesRollWeight(location, rarity, rates = baseRates) {
  const id = Object.hasOwn(fishData, location) ? location : "river";
  const rate = rates === baseRates && id === "clocktower" && rarity === "epic"
    ? 13.9 : rates[rarityKeys.indexOf(rarity)];
  return rate * legacyRarityCounts[id][rarity] / catalogLimits[rarity];
}
export function rollFish(location) {
  const buff = activeBuff();
  const rates = buff?.water.id === location ? buff.rates : baseRates;
  const fish = weightedPick(fishAt(location), item => speciesRollWeight(location, item.rarity, rates));
  const [status, multiplier] = weightedPick(statuses, item => item[2]);
  let baseWeight;
  do {
    baseWeight = fish.minWeight + Math.random() * (fish.maxWeight - fish.minWeight);
  } while (Math.random() < Math.min(0.1, baseWeight / 9999));
  return { name: fish.name, rarity: fish.rarity, location, status,
    weight: Number((baseWeight * multiplier).toFixed(2)),
    barSpeed: 200 + Math.min(fish.maxWeight * 0.5, 500) };
}
