import { castBaitCost, equipped, lures, rods } from "./equipment.js";
import { fishAt, fishingPool, locationList, waterById } from "./locations.js";
import { riftWater } from "./rift.js";
import { companionIds, BOSS_HP, bossAwards } from "./waters.js";

export const waters = [...locationList,riftWater];
export const hasCaught = (museum, name) => museum[name]?.count > 0;
// Only the most recent landing can wear NEW. Older saves have no such marker.
export function isNewCatch({recentCatches}, fish) {
  const latest = recentCatches[0];
  return !!latest?.discoveryGold && latest.name === fish.name && (!fish.id || fish.id === latest.id);
}
export const titleOf = id => id === "boss" ? "เจ้าแห่งคลื่น" :
  waters.some(w => w.id === id) ? "เจ้าถิ่น" + waterById(id).name : "";
export function collectionAt(museum,id) {
  const list = fishAt(id);
  const found = list.filter(f => hasCaught(museum,f.name)).length;
  return {found,total:list.length,complete:found === list.length};
}
export function readJournal(raw = {},museum) {
  const best = Number.isSafeInteger(raw?.best) ? Math.max(0,Math.min(BOSS_HP,raw.best)) : 0;
  const companions = Object.fromEntries(companionIds.map(id =>
    [id,Number.isSafeInteger(raw?.companions?.[id]) ? Math.max(0,raw.companions[id]) : 0]));
  const title = raw?.title;
  const earned = title === "boss" ? best > 0 : titleOf(title) && collectionAt(museum,title).complete;
  return {best,companions,title:earned ? title : "",buddy:companions[raw?.buddy] > 0 ? raw.buddy : "",
    aura:best >= bossAwards[1].goal && raw?.aura === true,
    tint:best >= bossAwards[2].goal && raw?.tint === true};
}

// Sum the actual probability intervals over all eligible statuses. Keep
// zero distinct from small, non-zero probabilities even on Cosmic fish.
export function speciesChances(pool) {
  const chances = new Map();
  let last = 0;
  for (const {fish,cumulative} of pool.pairs) {
    const mass = cumulative-last;
    if (mass > 0) chances.set(fish.name,(chances.get(fish.name)||0) + mass/pool.total);
    last = cumulative;
  }
  return chances;
}
export function oddsText(p) {
  return !p ? "0%" : p < 0.000001 ? "<0.0001%" : Number((p*100).toFixed(4)) + "%";
}
export function compareRods(species,tackle,buff,boosts) {
  return rods.map(item => {
    const {rod,lure} = equipped({...tackle,rod:item.id});
    const chances = speciesChances(fishingPool(species.location,rod,lure,buff,boosts));
    return {rod,owned:tackle.ownedRods.includes(rod.id),count:chances.size,chance:chances.get(species.name)||0};
  }).sort((a,b) => a.rod.price-b.rod.price);
}

// Compare fresh draws only. Retrying keeps the same fish. A rift cast costs
// one attempt regardless of rod, so there is no bait-efficiency ranking there.
export function targetPlans(fish,tackle,buff,boosts) {
  const rift = fish.location === riftWater.id;
  const options = [];
  for (const model of rods) {
    const {rod} = equipped({...tackle,rod:model.id});
    for (const lure of lures) {
      const pool = fishingPool(fish.location,rod,lure,buff,boosts);
      const chance = speciesChances(pool).get(fish.name);
      if (!chance) continue;
      const bait = rift ? 0 : castBaitCost(rod);
      const cost = (tackle.ownedRods.includes(rod.id) ? 0 : rod.price)
        + (tackle.ownedLures.includes(lure.id) ? 0 : lure.price);
      options.push({rod,lure,chance,bait,cost});
    }
  }
  const best = (a,b) => b.chance-a.chance || a.cost-b.cost || a.bait-b.bait;
  options.sort(best);
  const highest = options[0];
  const owned = options.find(item => !item.cost);
  const cheapest = options.reduce((a,b) => !a || b.cost < a.cost ? b : a,undefined);
  const efficient = rift ? null : options.sort((a,b) => b.chance/b.bait - a.chance/a.bait || best(a,b))[0];
  return {highest,owned,cheapest,efficient};
}
