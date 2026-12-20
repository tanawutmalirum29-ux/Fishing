// Each water has the same weight. Integrate actual species/status intervals so
// rare jackpots have their correct probability even on a short test run.
import { baitPacks, castBaitCost, lures } from "../js/equipment.js";
import { priceOf, catchXP } from "../js/economy.js";
import { drawFish, fishingPool, locationList } from "../js/locations.js";

export function rodEconomy(rod) {
  const perBait = baitPacks[0].price / baitPacks[0].quantity;
  const cost = perBait * castBaitCost(rod);
  let totalSales = 0, totalXP = 0, minSales = Infinity;
  for (const {id} of locationList) {
    const pool = fishingPool(id,rod,lures[0],null);
    let prior = 0, sales = 0;
    for (const pair of pool.pairs) {
      const mass = pair.cumulative - prior;
      const ticket = (prior + mass/2) / pool.total;
      prior = pair.cumulative;
      const samples = 16;
      const probability = mass / (pool.total * samples);
      for (let i=0; i<samples; i++) {
        const draws = [ticket,(i+.5)/samples];
        const fish = drawFish(pool,() => draws.shift());
        sales += probability * priceOf(fish);
        totalXP += probability * catchXP(fish);
      }
    }
    totalSales += sales;
    minSales = Math.min(minSales,sales);
  }
  const mean = totalSales / locationList.length;
  const net = mean - cost;
  return {net, netPerBait:net / castBaitCost(rod), xp:totalXP / locationList.length,
    net80:.8 * mean - cost, worst80:.8 * minSales - cost};
}
