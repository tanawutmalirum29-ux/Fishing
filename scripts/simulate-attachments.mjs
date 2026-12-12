// Compare each attachment on identical legal catches and movement seeds.
// Sample several budgets and varying input delays, including late counters.
import { advanceBattle, createBattle, setPull } from "../js/battle.js";
import { rods, lures, mods } from "../js/equipment.js";
import { fishingPool, locationList, drawFish } from "../js/locations.js";
import { priceOf } from "../js/economy.js";

function rng(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);
}
const samples = [];
for (const [r,l] of [["bamboo","wood"],["jade","dragonfly"],["carbon","gold"],["titanium","control"],
  ["dragon","giant"],["cosmic","cosmos"]]) {
  const rod = rods.find(i => i.id === r), lure = lures.find(i => i.id === l);
  for (const water of locationList) {
    const pool = fishingPool(water.id,rod,lure,null);
    if (!pool.total) continue;
    for (let i = 0; i < 48; i++) {
      const seed = Math.imul(samples.length+1,2654435761);
      const fish = drawFish(pool,rng(seed));
      samples.push({rod,lure,fish,seed});
    }
  }
}
function compare(mod) {
  let catches = 0, dead = 0, health = 0, seconds = 0, sales = 0, counters = 0;
  for (const {rod,lure,fish,seed} of samples) {
    const b = createBattle(fish,{rod,lure,mod},rng(seed));
    const delay = rng(seed ^ 0x1af);
    // Each decision takes between 120 and 480 ms. Pull a little harder
    // on some attempts. Leave room for warnings, overshoots and misses.
    const threshold = .73 + delay() * .11;
    while (!b.outcome && b.time < 90) {
      const safe = b.move !== "warning" && b.move !== "rush";
      setPull(b,b.move === "dead" || safe && (b.tension < (b.holding ? threshold : .48) || b.counter));
      advanceBattle(b,.12 + delay() * .36);
    }
    seconds += b.time;
    counters += b.perfects;
    if (b.outcome !== "caught") continue;
    catches++;
    health += b.hp;
    if (!b.hp) dead++;
    sales += priceOf({...fish,hp:b.hp});
  }
  return {id:mod.id,catches,dead,counters,meanHP:+(health/catches).toFixed(2),
    secondsPerCast:+(seconds/samples.length).toFixed(3),goldPerCast:+(sales/samples.length).toFixed(2)};
}
console.log(samples.length,"casts per attachment,",samples.length*mods.length,"total.");
console.table(mods.map(compare));
