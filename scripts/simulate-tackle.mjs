// Each row uses the same 13 waters equally. One landed fish per paid cast,
// no retries, gifts, quest rewards or temporary location buff.
import assert from "node:assert/strict";
import { rods, lures, baitPacks, castBaitCost } from "../js/equipment.js";
import { locationList, fishingPool, drawFish } from "../js/locations.js";
import { priceOf, catchXP } from "../js/economy.js";

let seed = 20261210;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const samples = 1000;
const rows = [];
for (const rod of rods) {
  for (const lure of lures) {
    // Compare sets with the same draws at each water, including the optional
    // second weight roll. Rare outliers then do not favor one set by chance.
    seed = 20261210;
    let weight = 0, sales = 0, xp = 0, oldXP = 0, distant = 0, special = 0;
    for (const { id } of locationList) {
      const pool = fishingPool(id, rod, lure, null);
      assert.ok(pool.pairs.length, [id, rod.id, lure.id].join("/"));
      for (let n = 0; n < samples; n++) {
        const draws = [random(), random(), random()];
        let index = 0;
        const fish = drawFish(pool, () => draws[index++]);
        assert.ok(fish.weight >= rod.min && fish.weight <= rod.max);
        weight += fish.weight;
        sales += priceOf(fish);
        xp += catchXP(fish);
        oldXP += Math.max(1, Math.floor(fish.weight / 2)) * ({ common: 4, rare: 3, epic: 2 }[fish.rarity] || 1);
        distant += Number(fish.rarity === "secret" || fish.rarity === "cosmic");
        special += Number(fish.status !== "ธรรมดา");
      }
    }
    const count = locationList.length * samples;
    rows.push({ rod: rod.id, lure: lure.id, kg: Math.round(weight/count),
      netG: Math.round(sales/count - castBaitCost(rod)*baitPacks[0].price/baitPacks[0].quantity),
      bait: castBaitCost(rod), netPerBait: Math.round(sales/count/castBaitCost(rod)-baitPacks[0].price/baitPacks[0].quantity),
      xp: Math.round(xp/count), oldXP: Math.round(oldXP/count), secretCosmicPct: +(100*distant/count).toFixed(2),
      specialPct: +(100*special/count).toFixed(1),
      castsFor50t: +(50000/(weight/count)).toFixed(1) });
  }
}
console.log(rows.length * locationList.length * samples, "landed fish. Net G includes 100 G per bait and each rod’s actual bait cost. 50t = daily 50,000 kg target / mean kg.");
console.table(process.argv.includes("--all") ? rows : rows.filter(r => r.lure === "wood"
  || (r.rod === "cosmic" && ["cosmos","giant","mutant","eclipse"].includes(r.lure))));
