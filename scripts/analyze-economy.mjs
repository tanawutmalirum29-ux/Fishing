// Reference measurements from main 091374e using the same quadrature.
// Columns are the previous G price, mean net G per landed cast and mean XP.
import assert from "node:assert/strict";
import { rods, lures } from "../js/equipment.js";
import { firstCatchGold } from "../js/economy.js";
import { speciesChances } from "../js/journal.js";
import { fishingPool, locationList, speciesByName } from "../js/locations.js";
import { rodEconomy } from "./rod-economy.mjs";
const reference = {
  bamboo:[0,150,78], jade:[3500,204,89], fiber:[10000,289,102], carbon:[50000,480,130],
  phoenix:[125000,637,153], titanium:[250000,685,160], dragon:[1000000,889,193],
  abyss:[5000000,1163,237], celestial:[25000000,1475,288], cosmic:[100000000,1835,346],
  hunter:[1000000,2058,459], titan:[5000000,6709,1117],
  leviathan:[25000000,10187,1584], sovereign:[100000000,14609,2263]
};
const paths = [
  ["bamboo","jade","fiber","carbon","phoenix","titanium","dragon","abyss","celestial","cosmic"],
  ["titanium","hunter","titan","leviathan","sovereign"]
];
const stats = new Map(rods.map(rod => [rod.id,{...rod,...rodEconomy(rod)}]));
const rows = [];
for (const path of paths) {
  for (const [i,id] of path.entries()) {
    const [price,net,xp] = reference[id];
    const item = stats.get(id), previous = stats.get(path[i-1]);
    // Each attempted cast pays full bait, even when it fails. No quest,
    // gift, potion, free refill, initial wallet or resale of a previous rod.
    assert.ok(item.worst80 > 0, id+" loses money at 80% success");
    assert.ok(Math.abs(item.xp-xp)<1, id+" changed XP pacing");
    assert.ok(item.net >= .85*net && item.net <= 1.05*net, id+" sale curve drift");
    if (previous) {
      assert.ok(item.price > previous.price && item.net > previous.net, id+" progression");
    } else if (rows.length) continue;
    rows.push({id, oldG:price, price:item.price, oldNet:net, net:Math.round(item.net),
      net80:Math.round(item.net80), worst80:Math.round(item.worst80), xp:Math.round(item.xp),
      oldCasts:previous ? Math.ceil(price/reference[previous.id][1]) : 0,
      casts:previous ? Math.ceil(item.price/previous.net) : 0,
      attempts80:previous ? Math.ceil(item.price/previous.net80) : 0});
  }
}
console.log("Wood lure, no buff, paid bait. Cast estimates use the preceding rod. Hunter branches from Titanium.");
console.table(rows);

// Discovery bonuses taper off as the album fills. Keep them out of ongoing
// sale income and compute the chance of at least one catch per species.
const landings = 24;
let bonus = 0;
for (const {id} of locationList) {
  const pool = fishingPool(id,stats.get("bamboo"),lures[0],null);
  for (const [name,p] of speciesChances(pool)) {
    bonus += firstCatchGold[speciesByName.get(name).rarity] * (1 - (1-p) ** landings);
  }
}
console.log("First",landings,"landings at one water, bamboo, empty museum. Expected discovery G",
  Math.round(bonus/locationList.length));
