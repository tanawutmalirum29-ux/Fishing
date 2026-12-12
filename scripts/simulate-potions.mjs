// Compare identical sessions with and without a potion. No map buffs, gifts,
// quests, refills or retries. A cast started before expiry keeps its bonus.
import assert from "node:assert/strict";
import { advanceBattle, createBattle, setPull } from "../js/battle.js";
import { rods, lures, baitPacks, castBaitCost } from "../js/equipment.js";
import { POTION_MS, potions } from "../js/items.js";
import { fishingPool, locationList, drawFish } from "../js/locations.js";
import { priceOf, catchXP } from "../js/economy.js";

const rolls = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2**32;
};
const baitG = baitPacks[0].price / baitPacks[0].quantity;
const sessions = 64;
const all = potions.map(p => p.id);
const duration = POTION_MS / 1000;
function simulate(rod, lure, boosts) {
  const cost = potions.filter(p => boosts.includes(p.id)).reduce((sum,p) => sum + p.price, 0);
  let net = 0, landed = 0, xp = 0, kg = 0, epicPlus = 0;
  for (const [index, {id}] of locationList.entries()) {
    const pool = fishingPool(id, rod, lure, null, boosts);
    for (let run = 0; run < sessions; run++) {
      let time = 0, sales = 0, spent = 0;
      const seed = (index * sessions + run + 1) * 1000;
      for (let cast = 0; time < duration; cast++) {
        // Separate sequences keep weight rerolls from shifting later tickets.
        const random = rolls(Math.imul(seed + cast, 2654435761));
        const miss = random() < .15;
        const fish = drawFish(pool, random);
        fish.boosts = boosts;
        const battle = createBattle(fish, {rod,lure}, rolls(seed + cast));
        while (!battle.outcome && battle.time < 90) {
          const safe = battle.move !== "warning" && battle.move !== "rush";
          setPull(battle, battle.move === "dead" || safe && (battle.tension < (battle.holding ? .78 : .46) || battle.counter));
          advanceBattle(battle, .1);
        }
        spent += baitG * castBaitCost(rod);
        // Normal cast animation, mean bite delay and 2s between attempts.
        time += .58 + .75 * (lure.id === "swift" ? 1 - lure.bonus : 1) + battle.time + 2;
        if (battle.outcome !== "caught" || miss) continue;
        sales += priceOf({...fish, hp:battle.hp});
        xp += catchXP(fish);
        kg += fish.weight;
        if (battle.tier >= 2) epicPlus++;
        landed++;
      }
      net += sales - spent - cost;
    }
  }
  const count = locationList.length * sessions;
  return { net:net/count, xp:xp/count, landed:landed/count, kg:kg/landed, epicPlus:epicPlus/landed };
}
const rows = [], individual = [];
for (const [rodId, lureId] of [["bamboo","wood"], ["jade","dragonfly"], ["fiber","silver"],
  ["phoenix","shrimp"], ["titanium","control"], ["dragon","giant"], ["cosmic","cosmos"],
  ["hunter","wood"], ["titan","wood"], ["sovereign","giant"]]) {
  const run = ids => simulate(rods.find(r => r.id === rodId), lures.find(l => l.id === lureId), ids);
  const base = run([]), money = run(["money"]), stack = run(all);
  const xp = run(["xp"]), heavy = run(["weight"]), luck = run(["luck"]);
  const pct = (a,b) => Math.round(100*(a/b-1));
  assert.equal(base.landed, money.landed);
  assert.equal(base.xp, money.xp);
  assert.equal(base.landed, heavy.landed);
  assert.ok(heavy.kg >= base.kg);
  assert.ok(xp.xp >= base.xp * 1.5);
  individual.push({ rod:rodId, extraXP:Math.round(xp.xp-base.xp),
    meanKgGainPct:pct(heavy.kg,base.kg), weightNetChangeG:Math.round(heavy.net-base.net),
    baseEpicPlusPct:+(base.epicPlus*100).toFixed(2), luckEpicPlusPct:+(luck.epicPlus*100).toFixed(2),
    luckNetChangeG:Math.round(luck.net-base.net) });
  rows.push({ rod:rodId, lure:lureId, landed:+base.landed.toFixed(1), baseG:Math.round(base.net),
    moneyG:Math.round(money.net), moneyGainPct:pct(money.net,base.net), allG:Math.round(stack.net),
    allGainPct:pct(stack.net,base.net), allXPGainPct:pct(stack.xp,base.xp) });
}
console.log(duration, "seconds,", sessions * locationList.length, "sessions per loadout per scenario, 15% extra misses. Net includes bait and potions.");
console.table(rows);
console.table(individual);
