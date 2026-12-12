import "./test-quests.mjs";
import assert from "node:assert/strict";
import { fishData, catalogLimits, legacyRarityCounts, legacyFishCount } from "../js/fish-data.js";
import { retiredFish } from "../js/retired-fish.js";
import { speciesByName, retiredSpeciesByName, speciesRollWeight, rarityKeys, fishAt, compareGuideFish, locationList, rollFish, buffRates } from "../js/locations.js";
import { generateAllQuests } from "./legacy-quests.mjs";
import { riftWater, riftSpecies } from "../js/rift.js";

const all = Object.values(fishData).flat();
const additions = { river:"rare", sea:"rare", deepsea:"epic", dreamgrove:"epic", lava:"legendary", frostlake:"legendary" };
assert.equal(all.length, 591);
assert.equal(speciesByName.size, 597);
assert.equal(riftSpecies.length, 6);
assert.ok(!locationList.some(water => water.id === riftWater.id), "The ticketed sea must stay outside the regular buff rotation");
assert.deepEqual(fishAt(riftWater.id), riftSpecies);
// All 597 fish, including the six expedition additions and the ticketed sea.
for (const {id} of [...locationList,riftWater]) {
  const source = fishAt(id);
  const guide = [...source].sort(compareGuideFish);
  for (let i=1; i<guide.length; i++) {
    const a = guide[i-1], b = guide[i];
    if (a.rarity !== b.rarity) assert.ok(rarityKeys.indexOf(a.rarity) < rarityKeys.indexOf(b.rarity),id);
    else if (a.maxWeight !== b.maxWeight) assert.ok(a.maxWeight < b.maxWeight,id);
    else assert.ok(a.minWeight <= b.minWeight,id);
  }
}
for (const fish of riftSpecies) {
  assert.equal(speciesByName.get(fish.name), fish);
  assert.ok(!all.some(regular => regular.name === fish.name), "Rift species must be distinct from the regular catalog");
}
assert.equal(retiredFish.length, 296);
assert.equal(retiredSpeciesByName.size, 296);
assert.equal(all.filter(f => f.questIndex >= legacyFishCount).length, 14);
assert.equal(new Set(all.map(f => f.questIndex)).size, 591);
const normal = [40.9, 35.19, 15.9, 5, 2.9, 0.1, 0.01];
const buffs = buffRates;
for (const {id} of locationList) {
  const list = fishAt(id);
  assert.equal(list.length, additions[id] ? 46 : 45);
  for (const rarity of rarityKeys) {
    const n = list.filter(f => f.rarity === rarity).length;
    assert.equal(n, catalogLimits[rarity] + Number(additions[id] === rarity));
    const i = rarityKeys.indexOf(rarity);
    const rate = id === "clocktower" && rarity === "epic" ? 13.9 : normal[i];
    assert.ok(Math.abs(n * speciesRollWeight(id, rarity) - legacyRarityCounts[id][rarity] * rate) < 1e-8);
    for (const buff of buffs) assert.ok(Math.abs(n * speciesRollWeight(id, rarity, buff) - legacyRarityCounts[id][rarity] * buff[i]) < 1e-8);
  }
  for (let i=0;i<100;i++) {
    const caught = rollFish(id);
    assert.ok(list.some(f => f.name === caught.name && f.rarity === caught.rarity));
    assert.ok(!retiredSpeciesByName.has(caught.name));
  }
}
const pool = generateAllQuests();
assert.equal(pool.length, 591*30+35);
assert.equal(new Set(pool.map(q => q.id)).size, pool.length);
const fishNameOf = q => q.type === "catchFishName" ? q.fishName : q.conditions?.find(c => c.field === "fishName")?.value;
assert.ok(!pool.some(q => riftSpecies.some(fish => fish.name === fishNameOf(q))), "Normal quests must not require ticket-only species");
const firstNames = new Map(), firstStatuses = new Map();
for (const q of pool) {
  const name = fishNameOf(q);
  if (name) {
    assert.ok(speciesByName.has(name));
    const map = q.type === "catchFishName" ? firstNames : firstStatuses;
    if (!map.has(name)) map.set(name,q);
  }
}
for (const f of all.filter(f => f.questIndex < legacyFishCount)) {
  assert.equal(firstNames.get(f.name).id, f.questIndex*5+1);
  assert.equal(firstStatuses.get(f.name).id, legacyFishCount*5+f.questIndex*25+1);
}
assert.equal(pool.find(q => q.type === "catchCount").id, legacyFishCount*30+1);

// Simulate a pre-trim save and impossible saved quests, without a browser.
const values = new Map();
globalThis.localStorage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
globalThis.window = {addEventListener(){}};
globalThis.document = {dispatchEvent(){}};
if (!globalThis.navigator) globalThis.navigator = {};
const old = retiredFish[0];
const active = all[0];
const oldItem = {name:old.name,rarity:old.rarity,location:old.location,weight:old.maxWeight,id:"legacy-catch",status:"ธรรมดา"};
const activeItem = {name:active.name,rarity:active.rarity,location:"river",weight:active.maxWeight,id:"active-catch",status:"ธรรมดา"};
const unknownItem = {...oldItem,name:"missing species",id:"unknown-catch"};
localStorage.setItem("gameData",JSON.stringify({money:2000,currentLevel:9,currentXP:17,playerId:"P-legacy",tackle:{bait:23},totalCasts:{value:123},totalWeight:{value:999},heaviestFish:{value:oldItem},inventory:[oldItem,activeItem,unknownItem],recentCatches:[oldItem,activeItem,unknownItem],museum:{[old.name]:{count:3,heaviest:old.maxWeight},[active.name]:{count:1,heaviest:active.maxWeight},[unknownItem.name]:{count:2,heaviest:5}},pendingFishing:{old:{fish:oldItem},active:{fish:activeItem}}}));
const good = {...firstNames.get(active.name),progress:2};
const bad = {id:999999,type:"catchFishName",fishName:old.name,description:"retired test",target:5,progress:3,rewardMoney:100};
const badMulti = {id:999998,type:"multi",conditions:[{field:"fishName",op:"=",value:old.name},{field:"status",op:"=",value:"ทอง"}],description:"retired status test",target:10,progress:4};
localStorage.setItem("quests", JSON.stringify([good,bad,badMulti]));
localStorage.setItem("lastQuestReroll","123");
localStorage.setItem("retiredFishQuests", JSON.stringify([bad]));
const save = await import("../js/save.js");
await save.saveReady;
const progression = await import("../js/progression.js");
assert.deepEqual(save.museumDiscoveryCounts(),{active:1});
assert.deepEqual(save.museumFish().map(f=>f.name),[active.name]);
assert.deepEqual(save.game.inventory,[activeItem]);
assert.deepEqual(save.game.recentCatches,[activeItem]);
assert.deepEqual(Object.keys(save.game.pendingFishing),["active"]);
assert.equal(save.game.totalCasts.value,0);
assert.equal(save.game.totalWeight.value,0);
assert.equal(save.game.heaviestFish.value,null);
assert.equal(save.game.currentLevel,9);
assert.equal(save.game.currentXP,17);
assert.equal(save.game.playerId,"P-legacy");
assert.equal(save.game.tackle.bait,23);
assert.equal(localStorage.getItem("retiredFishQuests"),null);
assert.ok(!localStorage.getItem("gameData").includes(old.name));
assert.ok(!localStorage.getItem("gameData").includes(unknownItem.name));
const migrated = progression.quests();
assert.equal(migrated.length,3);
assert.deepEqual(migrated[0],good);
assert.ok(migrated.slice(1).every(q => !retiredSpeciesByName.has(fishNameOf(q))));
assert.equal(new Set(migrated.map(q=>q.id)).size,3);
assert.equal(localStorage.getItem("retiredFishQuests"),null);
assert.ok(!localStorage.getItem("quests").includes(old.name));
assert.deepEqual(progression.quests(),migrated);
assert.equal(localStorage.getItem("lastQuestReroll"),"123");
assert.equal(save.game.money,2000);
const sale = await save.sellFish(["legacy-catch","unknown-catch"]);
assert.deepEqual(sale,{count:0,earnings:0});
await save.changeSave(s=>save.recordCatch(s,activeItem));
await save.changeSave(()=>{});
save.refreshGame();
assert.equal(save.game.totalCasts.value,1);
assert.equal(save.game.totalWeight.value,activeItem.weight);
assert.equal(save.game.heaviestFish.value.name,active.name);
assert.equal(save.game.museum[active.name].count,2);
assert.ok(!Object.hasOwn(save.game.museum,old.name));
// Even a legacy save with no retired fish left in storage needs a one-time
// reset because sold retired fish may be included in the aggregate totals.
localStorage.setItem("gameData",JSON.stringify({totalCasts:8,totalWeight:100,heaviestFish:activeItem,inventory:[activeItem],museum:{[active.name]:{count:1,heaviest:activeItem.weight}}}));
await save.changeSave(()=>{});
assert.equal(save.game.totalCasts.value,0);
assert.equal(save.game.totalWeight.value,0);
assert.equal(save.game.heaviestFish.value,null);
assert.equal(save.game.inventory.length,1);
assert.equal(save.game.museum[active.name].count,1);
console.log("Catalog quotas, original rarity odds, stable quest IDs and old-save migration passed.");

// An unstarted named + status task should be replaced even for an active
// species. A partially completed legacy task retains progress and payout.
const started = {...good,progress:good.target-1};
localStorage.setItem("quests",JSON.stringify([started,firstStatuses.get(active.name)]));
const [kept,replacement] = progression.quests();
assert.deepEqual(kept,started);
assert.equal(replacement.type,"catchLocation");
assert.equal(localStorage.getItem("lastQuestReroll"),"123");
assert.equal(progression.progressCatch(save.game,activeItem),1);
assert.equal(save.game.money,1500+started.rewardMoney);
assert.equal(progression.quests()[1].progress,1);
assert.equal(save.game.completedDockQuests,1);

// The displayed payout is fixed when dealt. One catch can finish two
// goals, each paid once, and the replacement starts with zero progress.
localStorage.removeItem("quests");
const state = {tackle:save.game.tackle,currentLevel:1,currentXP:0,money:0};
const deck = progression.quests(state,"river");
deck[0].progress = deck[0].target - 1;
deck[1].progress = deck[1].target - 1;
localStorage.setItem("quests",JSON.stringify(deck));
state.currentLevel = 31;
const plain = all.find(f => f.rarity === "common" && !deck.some(q => q.fishName === f.name));
const caught = {name:plain.name,status:"ธรรมดา",location:"river",rarity:"common"};
assert.equal(progression.progressCatch(state,caught),2);
assert.equal(state.money,deck[0].rewardMoney+deck[1].rewardMoney);
assert.equal(state.currentXP,deck[0].rewardXP+deck[1].rewardXP);
const next = progression.quests(state);
assert.ok(next.slice(0,2).every(q => q.progress === 0 && q.rewardMoney === 45*q.target));
assert.deepEqual(next.slice(2),deck.slice(2));
assert.equal(progression.progressCatch(state,caught),0);
assert.equal(state.completedDockQuests,2);
assert.equal(await progression.reroll(),true);
assert.equal(await progression.reroll(),false);
console.log("PASS dock quest migration, fixed payout, slot replacement and reroll cooldown");
