import assert from "node:assert/strict";
import { readIsland, editIsland, checkInInfo, dayPrize, islandView } from "../js/island.js";
import { equipped, lures, readTackle, rods, castBaitCost } from "../js/equipment.js";
import { speciesByName, fishingPool, simulationBuff } from "../js/locations.js";
import { speciesChances, targetPlans } from "../js/journal.js";
import { riftSpecies } from "../js/rift.js";

const start = Date.parse("2026-12-18T23:59:59+07:00");
const day = 86400000;
const state = {money:0, museum:{}, totalCasts:{value:0}, island:readIsland(undefined,{})};
const act = (...args) => editIsland(state,start,...args);
const names = [...speciesByName.keys()].slice(0,10);
assert.equal(act("upgrade","house",0),false);
assert.equal(act("theme","moon"),false);
assert.equal(act("theme","kelp"),false);
assert.deepEqual(state.island.owned,["reef"]);
assert.equal(act("feed"),false);
assert.equal(act("add",names[0]),false);
assert.equal(act("voyage","first10"),false);
assert.equal(act("voyage","haul500"),false);
assert.equal(act("daily"),true);
assert.equal(act("daily"),false);
assert.equal(state.money,dayPrize(1));
let earned = state.money;
for (let d=2; d<=31; d++) {
  const at = start+1000+(d-2)*day;
  state.island = readIsland(JSON.parse(JSON.stringify(state.island)),state.museum);
  assert.equal(checkInInfo(state.island,at).day,d === 31 ? 1 : d);
  assert.equal(editIsland(state,at,"daily"),true);
  assert.equal(editIsland(state,at,"daily"),false);
  assert.equal(editIsland(state,at-day,"daily"),false);
  earned += dayPrize(d === 31 ? 1 : d);
  assert.equal(state.money,earned);
  assert.equal(state.island.owned.includes("moon"),d>=7);
  assert.equal(state.island.owned.includes("aurora"),d>=30);
}
assert.ok(editIsland(state,start+34*day,"daily"));
assert.equal(state.island.streak,1);
assert.equal(state.island.best,31);
assert.ok(act("theme","aurora"));
const before = state.money;
assert.ok(act("upgrade","pier",0));
assert.equal(act("upgrade","pier",0),false);
assert.ok(act("theme","kelp"));
assert.equal(act("theme","kelp"),false);
assert.ok(act("theme","reef"));
assert.ok(act("theme","kelp"));
assert.equal(state.money,before-800-750);
for (const name of names) state.museum[name] = {count:1};
assert.ok(act("voyage","first10"));
assert.equal(act("voyage","first10"),false);
assert.equal(state.money,before-800-750+1000);
for (const name of names.slice(0,6)) assert.ok(act("add",name));
assert.equal(act("add",names[6]),false);
assert.ok(act("remove",names[0]));
assert.equal(act("add",names[1]),false);
assert.ok(act("feed"));
assert.equal(act("feed"),false);
assert.deepEqual(readIsland(state.island,state.museum),state.island);
assert.deepEqual(readIsland(state.island,{}).tank,[]);
assert.deepEqual(islandView({tank:[names[0],names[0],"bad"],theme:"x",levels:{garden:55},money:5000}),
  {tank:[names[0]],theme:"reef",statuses:{},levels:{house:0,pier:0,garden:2}});
console.log("PASS Bangkok midnight, 30-day cycle, missed days, unlocks, purchases, feeding and milestone receipts");

const shark = speciesByName.get("ปลาฉลามน้ำจืด");
const fresh = targetPlans(shark,readTackle(),null,[]);
assert.equal(fresh.owned,undefined);
assert.equal(fresh.highest.rod.id,"titan");
assert.equal(fresh.highest.bait,3);
const tackle = readTackle({ownedRods:["jade","fiber"],ownedLures:["silver"],
  skins:[{key:"1/rare",season:1,tier:"rare"}],skinByRod:{fiber:"1/rare"}});
for (const fish of [shark,riftSpecies.at(-1),speciesByName.get(names[0])]) {
  const buff = simulationBuff("river",1), boosts = ["luck"];
  const {owned,highest,efficient} = targetPlans(fish,tackle,buff,boosts);
  const all = [];
  for (const model of rods) for (const lure of lures) {
    const {rod} = equipped({...tackle,rod:model.id});
    const p = speciesChances(fishingPool(fish.location,rod,lure,buff,boosts)).get(fish.name) || 0;
    all.push({p,ratio:p/castBaitCost(rod),owned:tackle.ownedRods.includes(rod.id) && tackle.ownedLures.includes(lure.id)});
  }
  assert.equal(highest?.chance || 0,Math.max(...all.map(a => a.p)));
  assert.equal(owned?.chance || 0,Math.max(...all.filter(a => a.owned).map(a => a.p)));
  if (fish.location === "rift") assert.equal(efficient,null);
  else assert.equal(efficient.chance/efficient.bait,Math.max(...all.map(a=>a.ratio)));
}
console.log("PASS hunt plans use the full pool, skins, active buffs, potions, bait and rift rules");
