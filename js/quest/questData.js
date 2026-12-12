import { equipped } from "../equipment.js";
import { activeBuff, fishingPool, locationList, rarities } from "../locations.js";

// Keep a mix of quick catches, targeted fishing and one trip to another water.
// Replacing a completed slot preserves that mix even after many catches.
const slots = ["count","local","rarity","status","species","species","travel","awaySpecies"];
const choose = list => list[Math.floor(Math.random() * list.length)];
const maxExpectedCatches = 60;

export function questFishName(q) {
  return q.fishName || q.conditions?.find(c => c.field === "fishName")?.value;
}

function odds(pool,field) {
  const weights = new Map();
  let previous = 0;
  for (const {fish,status,cumulative} of pool.pairs) {
    const p = (cumulative - previous) / pool.total;
    previous = cumulative;
    const key = field === "fishName" ? fish.name : field === "rarity" ? fish.rarity : status;
    weights.set(key,(weights.get(key) || 0) + p);
  }
  return weights;
}

// Use the same rod limits and weighted draw as a real cast. A quest must
// remain achievable when the active location buff expires. Ignore potions.
function candidates(water,{rod,lure,buff},field) {
  const normal = fishingPool(water,rod,lure,null);
  const active = buff?.water.id === water ? fishingPool(water,rod,lure,buff) : normal;
  const base = odds(normal,field);
  const live = active === normal ? base : odds(active,field);
  return [...base].map(([value,p]) => ({value,p:Math.min(p,live.get(value) || 0)}))
    .filter(item => item.p >= 1 / maxExpectedCatches);
}

function quest(bonus,type,fields,label,target,chance = 1) {
  // Up to six goals can advance in one water. Pay a small share of the
  // 100 G bait cost per expected catch, with a ceiling for difficult rolls.
  const effort = Math.min(maxExpectedCatches,Math.ceil(target / chance));
  return {
    id:[type,...Object.values(fields),target].join("/"), type, ...fields,
    description:`${label} ${target} ตัว`, target, progress:0, completed:false,
    rewardMoney:(15 + 5 * bonus) * effort, rewardXP:(2 + bonus) * effort
  };
}

function pickQuest(index,tasks,gear,home) {
  const slot = slots[index];
  const old = tasks[index];
  const others = tasks.filter((q,i) => q && i !== index);
  const unused = (field,value) => !others.some(q => q[field] === value);
  const different = (field,options) => {
    const fresh = options.filter(o => o.value !== old?.[field]);
    return choose(fresh.length ? fresh : options);
  };
  if (slot === "count") {
    const target = choose([3,4,5,6].filter(n => n !== old?.target));
    return quest(gear.bonus,"catchCount",{},"จับปลาชนิดใดก็ได้",target);
  }
  function locationQuest() {
    const available = locationList.filter(w => unused("location",w.id));
    const here = available.find(w => w.id === home);
    const water = slot === "local" && here ? here : choose(available.filter(w => w.id !== home));
    const target = choose([5,6,7,8].filter(n => n !== old?.target));
    return quest(gear.bonus,"catchLocation",{location:water.id},"จับปลาที่" + water.name,target);
  }
  if (slot === "local" || slot === "travel") return locationQuest();
  if (slot === "rarity") {
    const choices = candidates(home,gear,"rarity").filter(o => o.value !== "common" && o.p >= .08);
    if (!choices.length) return locationQuest();
    const { value:rarity,p } = different("rarity",choices);
    const target = Math.max(1,Math.round(p * choose([10,15,20])));
    return quest(gear.bonus,"catchRarity",{rarity},"จับปลาระดับ" + rarities[rarity],target,p);
  }
  if (slot === "status") {
    const choices = candidates(home,gear,"status").filter(o => o.value !== "ธรรมดา");
    if (!choices.length) return locationQuest();
    const { value:status,p } = different("status",choices);
    const target = p >= 2 / maxExpectedCatches ? choose([1,2]) : 1;
    return quest(gear.bonus,"catchStatus",{status},"จับปลาสถานะ" + status,target,p);
  }
  const water = slot === "awaySpecies" ? tasks[slots.indexOf("travel")]?.location || home : home;
  const choices = candidates(water,gear,"fishName").filter(o => unused("fishName",o.value));
  // A migrated save can already have every feasible species in progress.
  if (!choices.length) return locationQuest();
  const { value:fishName,p } = different("fishName",choices);
  const target = p >= 2 / maxExpectedCatches ? choose([1,2]) : 1;
  return quest(gear.bonus,"catchFishName",{fishName},"จับ" + fishName,target,p);
}

export function dealQuests(state,location,previous = [],buff = activeBuff()) {
  const home = locationList.some(w => w.id === location) ? location : "river";
  // Lock the amounts at deal time, including across level-ups and gear changes.
  const bonus = Math.min(6,Math.floor(((state.currentLevel || 1) - 1) / 5));
  const gear = { ...equipped(state.tackle), buff, bonus };
  const tasks = previous.length ? previous.slice() : slots.map(() => null);
  for (let i=0; i<tasks.length; i++) {
    if (!tasks[i] || tasks[i].completed) tasks[i] = pickQuest(i,tasks,gear,home);
  }
  return tasks;
}
