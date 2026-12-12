import assert from "node:assert/strict";
import { rods, lures } from "../js/equipment.js";
import { fishingPool, locationList, rarityKeys, simulationBuff, speciesByName } from "../js/locations.js";
import { dealQuests } from "../js/quest/questData.js";

// Compute a single goal's probability from the eligible draw intervals,
// independently of the quest generator's grouping and candidate selection.
function chance(pool,q) {
  if (q.type === "catchCount" || q.type === "catchLocation") return 1;
  let last = 0, p = 0;
  for (const {fish,status,cumulative} of pool.pairs) {
    if (fish.name === q.fishName || fish.rarity === q.rarity || status === q.status)
      p += (cumulative - last) / pool.total;
    last = cumulative;
  }
  return p;
}
const original = Math.random;
let seed = 14733, count = 0;
try {
  Math.random = () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296;
  for (const tier of rarityKeys) assert.equal(rods.filter(r => r.rarity === tier).length,2);
  for (const {id} of locationList) for (const rod of rods) for (const lure of lures) {
    for (const level of [0,1,2,3]) {
      const [currentLevel,bonus] = [[1,0],[6,1],[30,5],[41,6]][level];
      const state = {currentLevel,tackle:{rod:rod.id,lure:lure.id}};
      const buff = simulationBuff(id,level);
      const deck = dealQuests(state,id,[],buff);
      assert.equal(deck.length,8);
      assert.equal(new Set(deck.map(q => q.id)).size,8);
      assert.equal(deck[0].type,"catchCount");
      assert.ok(deck[0].target >= 3 && deck[0].target <= 6);
      assert.equal(deck[1].location,id);
      assert.notEqual(deck[2].rarity,"common");
      assert.notEqual(deck[3].status,"ธรรมดา");
      assert.notEqual(deck[3].status,"สายรุ้ง");
      assert.notEqual(deck[6].location,id);
      assert.equal(speciesByName.get(deck[7].fishName).location,deck[6].location);
      assert.equal(new Set(deck.filter(q => q.fishName).map(q => q.fishName)).size,3);
      for (const q of deck) {
        const water = q.location || speciesByName.get(q.fishName)?.location || id;
        assert.ok(locationList.some(w => w.id === water));
        assert.notEqual(q.type,"multi");
        assert.equal(q.progress,0);
        const base = chance(fishingPool(water,rod,lure,null),q);
        const live = chance(fishingPool(water,rod,lure,buff),q);
        const expected = q.target / Math.min(base,live);
        assert.ok(expected > 0 && expected <= 60, [water,rod.id,lure.id,q.id,expected].join(" "));
        assert.equal(q.rewardMoney,Math.ceil(expected) * (15 + 5 * bonus));
        assert.equal(q.rewardXP,Math.ceil(expected) * (2 + bonus));
      }
      count++;
    }
  }
} finally { Math.random = original; }
console.log("PASS",count,"quest sets across all regular waters, rods, lures and buff levels");
