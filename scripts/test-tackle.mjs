import assert from "node:assert/strict";
import { BAIT_INTERVAL, baitLimit, rods, lures } from "../js/equipment.js";
import { locationList, fishingPool, drawFish, rarityKeys, fishingOdds, displayOdds, simulationBuff, activeBuff, buffSchedule, buffTierForRound, BUFF_ROUND_MS, BUFF_ACTIVE_MS } from "../js/locations.js";

let now = Date.UTC(2026, 0, 1, 13);
Date.now = () => now;
const saved = new Map();
globalThis.localStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, String(value)) };
globalThis.window = { addEventListener() {} };
globalThis.document = { dispatchEvent() {} };
if (!globalThis.navigator) globalThis.navigator = {};
const legacy = { money: 100000, inventory: [{ id: "old", name: "ปลาเดิม", weight: 3 }], custom: 73 };
localStorage.setItem("gameData", JSON.stringify(legacy));
const save = await import("../js/save.js");
await save.saveReady;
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
assert.equal(next(), now + BAIT_INTERVAL);
now += BAIT_INTERVAL;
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
const multipliers = { "ธรรมดา": 5, "ทอง": 10, "มรกต": 15, "เพชร": 20, "คริสตัล": 25, "สายรุ้ง": 50 };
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
assert.equal((await save.beginCast(water,attempt.fish)).error,attempt.fish.weight>500?"range":"stale");
console.log(combinations, "loadouts and deterministic buff/cast regression tests passed; distribution:", distribution);
