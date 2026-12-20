import { rodEconomy } from "./rod-economy.mjs";
import assert from "node:assert/strict";
import { BAIT_INTERVAL, MIN_BAIT_INTERVAL, baitRefillInterval, baitLimit, readTackle, settleBait, catalog, rods, lures, castBaitCost } from "../js/equipment.js";
import { firstCatchGold, priceOf } from "../js/economy.js";
import { publicCatch } from "../js/profiles.js";
import { fishStatuses, maximumBaseWeight, maxCatchWeightByStatus } from "../js/fish-rules.js";
import { locationList, fishingPool, drawFish, rarityKeys, fishingOdds, displayOdds, simulationBuff, activeBuff, buffSchedule, buffTierForRound, BUFF_ROUND_MS, BUFF_ACTIVE_MS } from "../js/locations.js";

let now = Date.UTC(2026, 0, 1, 13);
Date.now = () => now;
const saved = new Map();
globalThis.localStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, String(value)) };
globalThis.window = { addEventListener() {} };
globalThis.document = { dispatchEvent() {} };
if (!globalThis.navigator) globalThis.navigator = {};
const legacy = { money: 100000, inventory: [{ id: "old", name: "ปลากระดี่", weight: 3 }, { id: "old-rainbow", name: "จิตวิญญาณเทพเจ้าสายน้ำนิรันดร์", rarity: "cosmic", location: "river", status: "สายรุ้ง", weight: 333300 }], custom: 73 };
localStorage.setItem("gameData", JSON.stringify(legacy));
const save = await import("../js/save.js");
await save.saveReady;
// Test the shared fitting quote and atomic purchase without disturbing
// subsequent legacy/receipt fixtures.
const originalState = JSON.parse(localStorage.getItem("gameData"));
const selection = {rod:"fiber", lure:"silver"};
assert.deepEqual(await save.purchaseLoadout(selection, 14999), {ok:false,cost:0});
assert.equal(save.game.money, 100000);
assert.deepEqual(await save.purchaseLoadout(selection, 15000), {ok:true,cost:15000});
assert.equal(save.game.money, 85000);
assert.equal(save.game.tackle.rod, "fiber");
assert.equal(save.game.tackle.lure, "silver");
assert.deepEqual(await save.purchaseLoadout(selection, 15000), {ok:true,cost:0});
assert.equal(save.game.money, 85000);
assert.deepEqual(await save.purchaseLoadout({rod:"carbon",lure:"silver"}, 45000), {ok:true,cost:45000});
assert.equal(save.game.money, 40000);
assert.deepEqual(await save.purchaseLoadout({rod:"titanium",lure:"gold"}, 230000), {ok:false,cost:0});
assert.equal(save.game.money, 40000);
assert.ok(!save.game.tackle.ownedLures.includes("gold"));
assert.equal(save.game.tackle.rod, "carbon");
assert.deepEqual(await save.purchaseLoadout({rod:"invalid",lure:"wood"}, 0), {ok:false,cost:0});
// One permanent attachment at a time. A retry keeps HP and can use a new set.
assert.equal(save.game.tackle.mod, "standard");
assert.equal(await save.equipItems({mod:"guide"}), false);
assert.equal(await save.buyItem("mod","guide"), true);
assert.equal(await save.buyItem("mod","guide"), false);
assert.deepEqual(await save.purchaseLoadout({...selection,mod:"cushion"},2499), {ok:false,cost:0});
assert.deepEqual(await save.purchaseLoadout({...selection,mod:"cushion"},2500), {ok:true,cost:2500});
assert.equal(save.game.money,33000);
const injured = await save.beginCast("river");
assert.equal(injured.fish.hp,100);
assert.equal(injured.mod.id,"cushion");
assert.equal(await save.equipItems({mod:"guide"}),true);
assert.equal(await save.escapeCast(injured.id,17),true);
assert.equal((await save.beginCast("river",injured.fish)).error,"stale");
const second = await save.beginCast("river",{...injured.fish,hp:17});
assert.equal(second.mod.id,"guide");
const dead = await save.finishCast(second.id,undefined,0);
assert.equal(dead.fish.hp,0);
const stored = save.game.inventory.at(-1);
assert.equal(stored.fishingSnapshot.mod,"cushion");
assert.equal(stored.fishingSnapshot.finalGear.mod,"guide");
const fullPrice = priceOf({...stored,hp:undefined});
assert.equal(priceOf({...stored,hp:1}), fullPrice);
assert.equal(priceOf(stored), fullPrice / 2);
assert.equal(priceOf({...stored,boosts:["money"]}), fullPrice / 2 * 1.25);
assert.equal((await save.sellFish([stored.id])).earnings, fullPrice / 2);
await save.configureAutoSell({enabled:true,maxRarity:"cosmic"});
const auto = await save.beginCast("river");
const balance = save.game.money;
const result = await save.finishCast(auto.id,undefined,0);
assert.equal(result.autoSale,priceOf(auto.fish)/2);
assert.equal(result.discoveryGold,result.first ? firstCatchGold[result.fish.rarity] : 0);
assert.equal(save.game.money,balance + result.autoSale + result.discoveryGold);
assert.equal(save.game.recentCatches[0].hp,0);
localStorage.setItem("gameData", JSON.stringify(originalState));
await save.changeSave(() => {});
const sync = () => save.changeSave(() => {});
const stock = () => save.game.tackle.bait;
const next = () => save.game.tackle.nextBaitAt;
assert.deepEqual(save.game.inventory, legacy.inventory);
assert.equal(save.game.custom, 73);
assert.equal(save.game.money, legacy.money);
assert.equal(stock(), 10);
assert.equal(baitLimit(1), 10);
assert.equal(baitLimit(2), 12);
assert.equal(next(), null);
// Refill speed is monotonic and never drops below 90 seconds.
for (let level = 1; level <= 1000; level++) {
  assert.equal(baitRefillInterval(level), 300000 - 1000 * Math.floor(210 * Math.min(29, level - 1) / 29));
}
assert.equal(baitRefillInterval(0), BAIT_INTERVAL);
assert.equal(baitRefillInterval(NaN), BAIT_INTERVAL);
assert.equal(baitRefillInterval(29), 98000);
assert.equal(baitRefillInterval(30), MIN_BAIT_INTERVAL);
assert.equal(baitRefillInterval(31), MIN_BAIT_INTERVAL);
const t0 = now;
const legacyTimer = readTackle({bait: 0, nextBaitAt: t0 - BAIT_INTERVAL * 1.5});
settleBait(legacyTimer, 30, t0);
assert.equal(legacyTimer.bait, 2);
assert.equal(legacyTimer.baitIntervalMs, 90000);
assert.equal(legacyTimer.nextBaitAt, t0 + 45000);
settleBait(legacyTimer, 30, t0 + 44999);
assert.equal(legacyTimer.bait, 2);
settleBait(legacyTimer, 30, t0 + 45000 + 2 * 90000);
assert.equal(legacyTimer.bait, 5);
assert.equal(legacyTimer.nextBaitAt, t0 + 45000 + 3 * 90000);
settleBait(legacyTimer, 30, t0 + 1000 * 90000);
assert.equal(legacyTimer.bait, baitLimit(30));
assert.equal(legacyTimer.nextBaitAt, null);
const overflow = readTackle({bait: 100, nextBaitAt: t0});
settleBait(overflow, 30, t0);
assert.equal(overflow.bait, 100);
assert.equal(overflow.nextBaitAt, null);
// A real save mutation awards multiple levels with an active timer, keeping progress.
const beforeUpgrade = JSON.parse(localStorage.getItem("gameData"));
await save.changeSave(s => { s.tackle.bait = 9; });
now += BAIT_INTERVAL / 2;
await save.changeSave(s => save.awardXP(s, Array.from({length:29}, (_, i) => save.xpForLevel(i + 1)).reduce((a,b) => a+b,0)));
assert.equal(save.game.currentLevel, 30);
assert.equal(stock(), 9);
assert.equal(next(), now + 45000);
now += 44999;
await sync();
assert.equal(stock(), 9);
now += 1;
await sync();
assert.equal(stock(), 10);
now += 3 * MIN_BAIT_INTERVAL;
await sync();
assert.equal(stock(), 13);
now = t0;
localStorage.setItem("gameData", JSON.stringify(beforeUpgrade));
await sync();
assert.equal(await save.equipItems({ rod: "cosmic" }), false);
assert.equal(await save.buyItem("rod", "fiber"), true);
assert.equal(await save.buyItem("rod", "fiber"), false);
assert.equal(await save.buyItem("rod", "cosmic"), false);
assert.equal(await save.equipItems({ rod: "fiber", lure: "diamond" }), false);
assert.equal(save.game.tackle.rod, "bamboo");
assert.equal(await save.equipItems({ rod: "fiber" }), true);
assert.equal(save.game.money, 90000);
assert.equal(await save.buyItem("bait", "pocket"), true);
assert.equal(stock(), 20);
now += 48 * BAIT_INTERVAL;
await sync();
assert.equal(stock(), 20);
assert.equal(next(), null);
for (let i = 0; i < 11; i++) assert.ok((await save.beginCast("river")).fish);
assert.equal(stock(), 9);
assert.equal(next(), now + BAIT_INTERVAL);
assert.equal(save.game.money, 89000);
const firstAttempt = await save.beginCast("sea");
const fish = firstAttempt.fish;
assert.equal(await save.escapeCast(firstAttempt.id), true);
assert.equal(await save.escapeCast(firstAttempt.id), false);
assert.equal(stock(), 8);
// Check weight validation while enough bait remains to pay for a retry.
assert.equal((await save.beginCast("sea", { ...fish, weight: 2001 })).error, "range");
assert.equal(stock(), 8);
const retry = await save.beginCast("sea", fish);
assert.equal(retry.fish, fish);
assert.deepEqual(retry.snapshot, firstAttempt.snapshot);
assert.equal(await save.finishCast(firstAttempt.id), null);
assert.equal(await save.escapeCast(retry.id), true);
assert.equal(stock(), 3);
// The smaller starter capacity also makes the insufficient-retry path reachable.
assert.equal((await save.beginCast("sea", fish)).error, "bait");
assert.equal(stock(), 3);
now += BAIT_INTERVAL - 1;
await sync();
assert.equal(stock(), 3);
now += 1;
await sync();
assert.equal(stock(), 4);
now += 2.5 * BAIT_INTERVAL;
await sync();
assert.equal(stock(), 6);
assert.equal(next(), now + BAIT_INTERVAL/2);
now += 10 * BAIT_INTERVAL;
await sync();
assert.equal(stock(), 10);
assert.equal(next(), null);
await save.changeSave(s => save.awardXP(s, 100));
assert.equal(baitLimit(save.game.currentLevel), 12);
assert.equal(next(), now + baitRefillInterval(2));
now += baitRefillInterval(2);
await sync();
assert.equal(stock(), 11);
await save.changeSave(s => { s.money = 0; s.tackle.bait = 0; });
assert.equal((await save.beginCast("river")).error, "bait");
assert.equal(stock(), 0);
assert.equal(await save.claimEmergencyBait(), true);
assert.equal(await save.claimEmergencyBait(), false);
assert.ok((await save.beginCast("river")).fish);
assert.equal(await save.claimEmergencyBait(), false);
assert.equal((await save.beginCast("sea", fish)).error, "bait");
now += BAIT_INTERVAL;
await sync();
assert.equal(stock(), 1);
assert.equal(await save.claimEmergencyBait(), false);
await save.beginCast("river");
await save.changeSave(s => { s.money = 1000; });
assert.equal(await save.claimEmergencyBait(), false);

let seed = 37;
const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
const multipliers = { "ธรรมดา": 1, "ทอง": 1.4, "มรกต": 2, "เพชร": 2.8, "คริสตัล": 3.8, "สายรุ้ง": 5 };
assert.deepEqual(Object.fromEntries(fishStatuses.map(([status, multiplier]) => [status, multiplier])), multipliers);
assert.deepEqual(fishStatuses.map(row => row[2]), [80, 6, 5, 3.999, 1, 0.001]);
assert.equal(maximumBaseWeight, 6666);
assert.deepEqual(Object.values(maxCatchWeightByStatus), [6666, 9332.4, 13332, 18664.8, 25330.8, 33330]);
const expectedRodRanges = {
  bamboo: [0, 100], fiber: [0, 400], carbon: [0, 1000], titanium: [0, 3000],
  dragon: [0, 6666], abyss: [0, 13332], celestial: [0, 25330.8], cosmic: [0, 33330],
  hunter: [20, 1000], titan: [100, 3000], leviathan: [300, 6666], sovereign: [600, 13332],
  jade: [0, 220], phoenix: [0, 1900]
};
assert.deepEqual(Object.fromEntries(rods.map(rod => [rod.id, [rod.min, rod.max]])), expectedRodRanges);
assert.deepEqual(rods.map(castBaitCost), [1,1,1,1,1,1,1,1,2,3,4,5,1,1]);
assert.deepEqual(rods.map(r=>r.luck), [0,5,10,20,100,250,500,1000,10,20,30,40,2,15]);
assert.deepEqual(new Set(catalog.rod),new Set(rods));
assert.deepEqual(new Set(catalog.lure),new Set(lures));
for (let i=1; i<catalog.rod.length; i++) {
  const prev = catalog.rod[i-1], next = catalog.rod[i];
  assert.ok(prev.max < next.max || prev.max === next.max && prev.min <= next.min, next.id);
}
for (let i=1; i<catalog.lure.length; i++) {
  const prev = catalog.lure[i-1], next = catalog.lure[i];
  assert.ok(next.effect ? !prev.effect || prev.price <= next.price : !prev.effect && prev.luck <= next.luck, next.id);
}
const cosmicRod = rods.find(rod => rod.id === "cosmic");
// The old normal catch remains displayable and sellable at its original rate.
const historical = {name:"ปลาน้ำแข็งจิ๋ว",status:"ธรรมดา",weight:4};
assert.deepEqual(publicCatch(historical),historical);
assert.equal(publicCatch({...historical,weightVersion:2}),null);
assert.equal(priceOf(historical),6 * 4 ** .85);
assert.equal(priceOf({...historical,weightVersion:2,weight:.8}),30 * .8 ** .85);
const ice = fishingPool("frostlake",rods[0],lures[0],null);
const index = ice.pairs.findIndex(p=>p.fish.name === historical.name && p.status === "ธรรมดา");
assert.ok(index >= 0);
const start = index ? ice.pairs[index-1].cumulative : 0;
for (const [quantile,expected] of [[0,.2],[.5,.5],[1-Number.EPSILON,.8]]) {
  const draws = [(start+ice.pairs[index].cumulative)/2/ice.total, quantile];
  const fish = drawFish(ice,()=>draws.shift());
  assert.equal(fish.weight,expected);
  assert.equal(fish.weightVersion,2);
}
// Exercise every status at the actual upper endpoint in each map, rather than
// depending on a random draw to find the very rare rainbow state.
for (const water of locationList) {
  const pool = fishingPool(water.id, cosmicRod, lures[0], null);
  for (const [status, multiplier] of Object.entries(multipliers)) {
    const i = pool.pairs.findIndex(pair => pair.fish.maxWeight === maximumBaseWeight && pair.status === status);
    assert.ok(i >= 0, water.id + "/" + status);
    const pair = pool.pairs[i];
    const low = i ? pool.pairs[i - 1].cumulative : 0;
    const ticket = (low + (pair.cumulative - low) / 2) / pool.total;
    const draws = [ticket, 1 - Number.EPSILON];
    const caught = drawFish(pool, () => draws.shift());
    assert.equal(caught.status, status);
    assert.equal(caught.weightVersion, 2);
    assert.equal(caught.weight, Number((maximumBaseWeight * multiplier).toFixed(2)));
  }
}
let combinations = 0;
for (const water of locationList) {
  for (const rod of rods) {
    for (const lure of lures) {
      let previous = null;
      for (const level of [0, 1, 2, 3]) {
        const buff = simulationBuff(water.id, level);
        combinations++;
        const pool = fishingPool(water.id, rod, lure, buff);
        assert.ok(pool.total > 0);
        assert.equal(fishingPool(water.id, rod, lure, buff), pool);
        const odds = rarityKeys.map(key => fishingOdds(pool)[key]);
        assert.ok(Math.abs(odds.reduce((a,b) => a+b,0) - 1) < 1e-10);
        assert.equal(displayOdds(pool).reduce((sum, row) => sum + Math.round(Number(row.percent)*10000), 0), 1000000);
        if (previous) for (let k = 1; k < rarityKeys.length; k++) {
          assert.ok(odds.slice(k).reduce((a,b) => a+b,0) + 1e-10 >= previous.slice(k).reduce((a,b) => a+b,0), [water.id,rod.id,lure.id,level,k].join("/"));
        }
        previous = odds;
        for (const pair of pool.pairs) {
          assert.equal(pair.multiplier, multipliers[pair.status]);
          assert.ok(pair.fish.minWeight * pair.multiplier <= rod.max);
          assert.ok(pair.fish.maxWeight * pair.multiplier >= rod.min);
        }
        const eligible = new Map(pool.pairs.map(pair => [pair.fish.name, pair.fish]));
        for (let n = 0; n < 6; n++) {
          const fish = drawFish(pool, random);
          const source = eligible.get(fish.name);
          const m = multipliers[fish.status];
          assert.ok(fish.weight >= rod.min && fish.weight <= rod.max);
          assert.ok(fish.weight >= source.minWeight*m-0.005 && fish.weight <= source.maxWeight*m+0.005);
          if (level === 3) assert.notEqual(fish.rarity, "common");
        }
      }
    }
  }
}
assert.equal(combinations, locationList.length * rods.length * lures.length * 4);
// Compare equal-price rods under every water, lure and buff. The farming
// filter must never beat a collection rod at Secret or Cosmic odds.
const pairedRods = [["dragon","hunter"],["abyss","titan"],["celestial","leviathan"],["cosmic","sovereign"]].map(ids=>ids.map(id=>rods.find(r=>r.id===id)));
let balanceCases=0;
for (const {id} of locationList) for (const lure of lures) for (let level=0;level<=3;level++) {
  const buff=simulationBuff(id,level);
  for (const [standard,farm] of pairedRods) {
    const a=fishingOdds(fishingPool(id,standard,lure,buff));
    const b=fishingOdds(fishingPool(id,farm,lure,buff));
    for (const tier of ["secret","cosmic"]) assert.ok(a[tier]>b[tier], [id,lure.id,level,standard.id,tier,a[tier],b[tier]].join("/"));
    balanceCases++;
  }
}
// Compare net income per paid bait using the same quadrature as the report.
for (const [standard,farm] of pairedRods) {
  assert.equal(standard.price,farm.price);
  const ratio=rodEconomy(farm).netPerBait/rodEconomy(standard).netPerBait;
  assert.ok(ratio>1 && ratio<2.5, farm.id+" net per bait ratio "+ratio);
  console.log(standard.id,farm.id,"net per bait ratio",ratio.toFixed(2));
}
console.log(balanceCases,"equal-price rarity comparisons passed.");
const empty = fishingPool("river", { min: 999999, max: 1000000, luck: 100 }, lures[0], null);
assert.equal(drawFish(empty), null);
// Verify the relative probability mass directly, including specialist effects.
const wide = rods.find(r => r.id === "cosmic");
function chance(rod, lure, match) {
  const { pairs, total } = fishingPool("sea", rod, lure, null);
  let prev = 0, sum = 0;
  for (const pair of pairs) {
    if (match(pair)) sum += pair.cumulative - prev;
    prev = pair.cumulative;
  }
  return sum/total;
}
const rare = pair => ["secret", "cosmic"].includes(pair.fish.rarity);
const special = pair => pair.status !== "ธรรมดา";
assert.ok(chance(wide, lures[7], rare) > chance(wide, lures[0], rare));
assert.ok(chance(wide, lures[10], rare) > chance(wide, lures[0], rare));
assert.ok(chance(wide, lures[9], special) > chance(wide, lures[0], special));
// UTC boundaries, all-map rotation, refresh/reload and deterministic distribution.
const midnight = Date.UTC(2026,0,2);
assert.equal(buffSchedule(midnight - 1).active, false);
assert.equal(buffSchedule(midnight - 1).seconds, 1);
assert.equal(buffSchedule(midnight).active, true);
assert.equal(buffSchedule(midnight).seconds, 900);
assert.equal(buffSchedule(midnight + BUFF_ACTIVE_MS - 1).seconds, 1);
assert.equal(activeBuff(midnight + BUFF_ACTIVE_MS), null);
assert.equal(buffSchedule(midnight + BUFF_ROUND_MS).active, true);
const beforeMidnight = buffSchedule(midnight - BUFF_ROUND_MS);
assert.equal(locationList[(locationList.indexOf(beforeMidnight.water)+1)%locationList.length].id, buffSchedule(midnight).water.id);
const visited = new Set();
for (let n=0;n<locationList.length;n++) {
  const t=midnight+n*BUFF_ROUND_MS;
  const a=buffSchedule(t), b=buffSchedule(new Date(t+1234));
  assert.equal(a.level,b.level);
  assert.equal(a.water.id,b.water.id);
  visited.add(a.water.id);
}
assert.equal(visited.size,locationList.length);
const distribution = [0,0,0];
for(let n=1000000;n<1100000;n++) distribution[buffTierForRound(n)-1]++;
assert.ok(Math.abs(distribution[0]/100000-.9)<.004);
assert.ok(Math.abs(distribution[1]/100000-.099)<.004);
assert.ok(Math.abs(distribution[2]/100000-.001)<.0006);
// Crossing a buff boundary cannot alter a paid fish or its equipment snapshot;
// retry uses the same specimen and cannot land a previously redeemed token.
await save.changeSave(s=>{s.tackle.bait=20;s.tackle.rod="fiber";});
now=midnight;
const water = buffSchedule(now).water.id;
const attempt = await save.beginCast(water);
assert.equal(attempt.snapshot.buffLevel, buffSchedule(now).level);
const specimen = JSON.stringify(attempt.fish);
now += BUFF_ACTIVE_MS + 1000;
assert.equal(activeBuff(), null);
assert.equal(await save.equipItems({rod:"bamboo"}),true);
assert.equal(JSON.stringify(attempt.fish),specimen);
assert.equal(attempt.rod.id,"fiber");
const before = save.game.totalCasts.value;
let progress = 0;
const finish = await save.finishCast(attempt.id, () => ++progress);
assert.deepEqual(finish.fish,attempt.fish);
assert.equal(await save.finishCast(attempt.id, () => ++progress),null);
assert.equal(save.game.totalCasts.value,before+1);
assert.equal(progress,1);
assert.equal((await save.beginCast(water,attempt.fish)).error,attempt.fish.weight>100?"range":"stale");
// Specialist charges are paid once, insufficient bait cannot create a cast,
// switching back to an owned standard rod still permits a one-bait cast.
await save.changeSave(s=>{
  s.tackle.ownedRods.push("sovereign");
  s.tackle.rod="sovereign";
  s.tackle.bait=4;
  s.tackle.nextBaitAt=null;
});
assert.deepEqual(await save.beginCast("river"),{error:"bait",cost:5});
assert.equal(stock(),4);
await save.changeSave(s=>{s.tackle.bait=10;});
const farmAttempt=await save.beginCast("river");
assert.equal(farmAttempt.cost,5);
assert.equal(farmAttempt.snapshot.baitCost,5);
assert.equal(stock(),5);
assert.ok(farmAttempt.fish.weight>=600 && farmAttempt.fish.weight<=13332);
assert.equal(await save.escapeCast(farmAttempt.id),true);
const farmRetry=await save.beginCast("river",farmAttempt.fish);
assert.equal(farmRetry.cost,5);
assert.deepEqual(farmRetry.snapshot,farmAttempt.snapshot);
assert.equal(stock(),0);
const farmFinish=await save.finishCast(farmRetry.id);
assert.equal(farmFinish.fish.castId,farmAttempt.fish.castId);
assert.equal(await save.finishCast(farmRetry.id),null);
assert.equal(await save.equipItems({rod:"bamboo"}),true);
await save.changeSave(s=>{s.tackle.bait=1;});
assert.equal((await save.beginCast("river")).cost,1);
assert.equal(stock(),0);
console.log(combinations, "loadouts and deterministic buff/cast regression tests passed; distribution:", distribution);
