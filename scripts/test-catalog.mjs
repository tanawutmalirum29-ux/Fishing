import assert from "node:assert/strict";
import { fishData, catalogLimits, legacyRarityCounts, legacyFishCount } from "../js/fish-data.js";
import { retiredFish } from "../js/retired-fish.js";
import { speciesByName, retiredSpeciesByName, speciesRollWeight, rarityKeys, fishAt, locationList, rollFish } from "../js/locations.js";
import { generateAllQuests } from "../js/quest/questData.js";

const all = Object.values(fishData).flat();
assert.equal(all.length, 585);
assert.equal(speciesByName.size, 585);
assert.equal(retiredFish.length, 296);
assert.equal(retiredSpeciesByName.size, 296);
assert.equal(all.filter(f => f.questIndex >= legacyFishCount).length, 8);
assert.equal(new Set(all.map(f => f.questIndex)).size, 585);
const normal = [40.9, 35.19, 15.9, 5, 2.9, 0.1, 0.01];
const buffs = [[35.8,34.59,18.91,7,5,.5,.01],[34.9,33.19,16.9,8,5.9,1.9,.1],[0,33,24.91,13,8,5,1]];
for (const {id} of locationList) {
  const list = fishAt(id);
  assert.equal(list.length, 45);
  for (const rarity of rarityKeys) {
    const n = list.filter(f => f.rarity === rarity).length;
    assert.equal(n, catalogLimits[rarity]);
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
assert.equal(pool.length, 585*30+35);
assert.equal(new Set(pool.map(q => q.id)).size, pool.length);
const fishNameOf = q => q.type === "catchFishName" ? q.fishName : q.conditions?.find(c => c.field === "fishName")?.value;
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
globalThis.localStorage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};
globalThis.window = {addEventListener(){}};
globalThis.document = {dispatchEvent(){}};
if (!globalThis.navigator) globalThis.navigator = {};
const old = retiredFish[0];
const active = all[0];
const oldItem = {name:old.name,rarity:old.rarity,location:old.location,weight:old.maxWeight,id:"legacy-catch",status:"ธรรมดา"};
localStorage.setItem("gameData",JSON.stringify({money:2000,inventory:[oldItem],museum:{[old.name]:{count:3,heaviest:old.maxWeight},[active.name]:{count:1,heaviest:active.maxWeight}}}));
const good = {...firstNames.get(active.name),progress:2};
const bad = {id:999999,type:"catchFishName",fishName:old.name,description:"retired test",target:5,progress:3,rewardMoney:100};
const badMulti = {id:999998,type:"multi",conditions:[{field:"fishName",op:"=",value:old.name},{field:"status",op:"=",value:"ทอง"}],description:"retired status test",target:10,progress:4};
localStorage.setItem("quests", JSON.stringify([good,bad,badMulti]));
localStorage.setItem("lastQuestReroll","123");
const save = await import("../js/save.js");
await save.saveReady;
const progression = await import("../js/progression.js");
assert.deepEqual(save.museumDiscoveryCounts(),{active:1,archived:1});
const legacyMuseum = save.museumFish().find(f=>f.name===old.name);
assert.equal(legacyMuseum.rarity,old.rarity);
assert.equal(legacyMuseum.location,old.location);
assert.equal(legacyMuseum.count,3);
assert.equal(legacyMuseum.retired,true);
assert.deepEqual(save.game.inventory,[oldItem]);
const migrated = progression.quests();
assert.equal(migrated.length,3);
assert.deepEqual(migrated[0],good);
assert.ok(migrated.slice(1).every(q => !retiredSpeciesByName.has(fishNameOf(q))));
assert.equal(new Set(migrated.map(q=>q.id)).size,3);
assert.deepEqual(JSON.parse(localStorage.getItem("retiredFishQuests")),[bad,badMulti]);
assert.deepEqual(progression.quests(),migrated);
assert.equal(localStorage.getItem("lastQuestReroll"),"123");
assert.equal(save.game.money,2000);
const sale = await save.sellFish(["legacy-catch"]);
assert.equal(sale.count,1);
assert.ok(sale.earnings>0);
assert.equal(save.game.museum[old.name].count,3);
console.log("Catalog quotas, original rarity odds, stable quest IDs and old-save migration passed.");
