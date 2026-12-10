// Compare original and candidate buff weights with the production fishing pool.
import assert from "node:assert/strict";
import { rods, lures, baitPacks, castBaitCost } from "../js/equipment.js";
import { locationList, fishingPool, fishingOdds, drawFish, simulationBuff } from "../js/locations.js";
import { priceOf, catchXP } from "../js/economy.js";
const old = [[35.8,34.59,18.91,7,5,.5,.01],[34.9,33.19,16.9,8,5.9,1.9,.1],[0,33,24.91,13,8,5,1]];
const samples = Math.max(1, Number(process.argv.find(a=>a.startsWith("--samples="))?.split("=")[1]) || 128);
const bait = baitPacks[0].price/baitPacks[0].quantity;
let seed=20261210;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
function sample(pool, rod){
  assert.ok(pool.total>0);
  const odds=fishingOdds(pool);
  let g=0,xp=0,kg=0;
  seed=20261210;
  for(let i=0;i<samples;i++){
    const draws=[random(),random(),random()];let n=0;
    const f=drawFish(pool,()=>draws[n++]);
    g+=priceOf(f)-bait*castBaitCost(rod);xp+=catchXP(f);kg+=f.weight;
  }
  return {high:100*(odds.secret+odds.cosmic),g:g/samples,xp:xp/samples,kg:kg/samples};
}
const focus=new Set(["river/bamboo/wood","river/cosmic/cosmos","river/cosmic/eclipse","river/sovereign/eclipse","sea/sovereign/eclipse"]);
const rows=[];const aggregates=new Map();
let cases=0;
for(const water of locationList)for(const rod of rods)for(const lure of lures){
  const key=[water.id,rod.id,lure.id].join("/");
  for(let level=0;level<=3;level++){
    const before=sample(fishingPool(water.id,rod,lure,level?{water,rates:old[level-1]}:null),rod);
    const after=sample(fishingPool(water.id,rod,lure,simulationBuff(water.id,level)),rod);
    if(level===0)assert.deepEqual(after,before);
    const row={set:key,level,oldHigh:+before.high.toFixed(4),newHigh:+after.high.toFixed(4),
      oldNetG:Math.round(before.g),newNetG:Math.round(after.g),
      oldXP:Math.round(before.xp),newXP:Math.round(after.xp),
      oldKg:Math.round(before.kg),newKg:Math.round(after.kg)};
    if(focus.has(key))rows.push(row);
    const a=aggregates.get(level)||{n:0,oldG:0,newG:0,oldXP:0,newXP:0,oldKg:0,newKg:0};
    a.n++;a.oldG+=before.g;a.newG+=after.g;a.oldXP+=before.xp;a.newXP+=after.xp;a.oldKg+=before.kg;a.newKg+=after.kg;aggregates.set(level,a);
    cases++;
  }
}
console.log(cases,"loadouts, exact upper-tier odds; paired seeded samples per model/loadout:",samples);
console.table(rows);
console.table([...aggregates].map(([level,{n,...totals}])=>({level,...Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,Math.round(v/n)]))})));
console.log("Equal-weight loadout averages are diagnostic, not player forecasts. Landed casts only; net sales subtract each rod’s actual bait cost.");
