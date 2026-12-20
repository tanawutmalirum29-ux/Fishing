import assert from "node:assert/strict";
import { createBattle } from "../js/battle.js";
import { rods, lures } from "../js/equipment.js";
import { catchXP, firstCatchGold, perfectXPPercent, priceOf } from "../js/economy.js";
import { activeBoosts, discoveries, potions, POTION_MS, readBag, timeLeft } from "../js/items.js";
import { expeditionFish } from "../js/fish-data.js";
import { drawFish, fishingOdds, fishingPool, simulationBuff } from "../js/locations.js";

const start = Date.UTC(2026, 11, 18, 13, 42);
let now = start;
Date.now = () => now;
const saved = new Map();
globalThis.localStorage = {
  getItem: k => saved.get(k) ?? null,
  setItem: (k,v) => saved.set(k,String(v)),
  removeItem: k => saved.delete(k)
};
globalThis.window = { addEventListener() {} };
globalThis.document = { dispatchEvent() {} };
const ids = ["money","xp","weight","luck"];
const total = potions.reduce((sum,p) => sum + p.price, 0);
assert.equal(total, 6500);
assert.equal(POTION_MS, 300000);
assert.equal(timeLeft(now + 3600500), "1:00:01");
assert.equal(timeLeft(now - 1), "00:00");
assert.deepEqual(readBag({
  items:{ money:1, rod_piece:12, xp:-2, luck:1.5, weight:"3" },
  expiresAt:{ money:now, weight:now-1, luck:now+1, rod_piece:now+999 },
  claimed:[3,3,0,-1]
}), { items:{ money:1, rod_piece:12 }, expiresAt:{ luck:now+1 }, claimed:[3] });
localStorage.setItem("gameData",JSON.stringify({money:total+1000}));
const save = await import("../js/save.js");
await save.saveReady;
assert.deepEqual(save.game.bag,{ items:{}, expiresAt:{}, claimed:[] });
assert.equal(await save.buyItem("boost","no-such-item"), false);
assert.equal(await save.usePotion("money"), false);
for (const id of [...ids,"money"]) assert.ok(await save.buyItem("boost",id));
assert.equal(await save.buyItem("boost","money"), false);
assert.equal(save.game.money,0);
assert.deepEqual(activeBoosts(save.game.bag),[]);
assert.equal(save.game.bag.items.money,2);

// A second document shares the save lock. Only the first use gets the last bottle.
const other = await import("../js/save.js?tab");
await other.saveReady;
const results = await Promise.all([save.usePotion("xp"),other.usePotion("xp")]);
assert.deepEqual(results.sort(),[false,true]);
for (const id of ["money","weight","luck"]) assert.ok(await save.usePotion(id));
now += 65000;
assert.equal(timeLeft(save.game.bag.expiresAt.money),"03:55");
assert.ok(await other.usePotion("money"));
save.refreshGame();
assert.equal(timeLeft(save.game.bag.expiresAt.money),"08:55");
assert.deepEqual(save.game.bag.items,{});
assert.deepEqual(activeBoosts(save.game.bag),ids);
const expires = {...save.game.bag.expiresAt};
const cast = await save.beginCast("river");
assert.deepEqual(cast.fish.boosts,ids);
assert.equal(cast.snapshot.luck,60);
assert.deepEqual(save.game.bag.expiresAt,expires);
assert.ok(await save.escapeCast(cast.id));
now = start + POTION_MS;
assert.deepEqual(activeBoosts(save.game.bag),["money"]);
now += POTION_MS;
assert.deepEqual(activeBoosts(save.game.bag),[]);
assert.equal((await save.beginCast("river",{...cast.fish,boosts:[]})).error,"stale");
const retry = await save.beginCast("river",cast.fish);
assert.deepEqual(retry.fish.boosts,ids);
const landed = await save.finishCast(retry.id);
assert.equal(await save.finishCast(retry.id),null);
const { boosts, ...plain } = landed.fish;
assert.equal(landed.xp, Math.ceil(catchXP(plain)*1.5));
assert.equal(landed.perfectXP,0);
assert.equal(landed.perfectPercent,0);
for (const n of [0,1,2,3,6,7,100]) {
  const base = catchXP(landed.fish);
  assert.equal(perfectXPPercent(n),Math.min(n,6)*5);
  assert.equal(catchXP(landed.fish,n),base+Math.ceil(base*Math.min(n,6)*5/100));
}
for (const invalid of [-1,1.5,NaN,Infinity,"6",null])
  assert.equal(catchXP(landed.fish,invalid),catchXP(landed.fish));
assert.equal(priceOf(landed.fish), priceOf(plain)*1.25);
const ordinary = await save.beginCast("river");
assert.equal(ordinary.fish.boosts,undefined);
assert.equal(ordinary.snapshot.luck,0);
const skilled = await save.finishCast(ordinary.id,undefined,100,null,2);
assert.equal(skilled.perfectPercent,10);
assert.equal(skilled.perfectXP,Math.ceil(catchXP(skilled.fish)*.10));
assert.equal(skilled.xp,catchXP(skilled.fish)+skilled.perfectXP);
assert.equal(await save.finishCast(ordinary.id,undefined,100,null,6),null);
// A potion used now cannot reprice previously stored catches.
await save.changeSave(s => { s.money = 1000; s.bag.items.money = 1; });
assert.ok(await save.usePotion("money"));
assert.equal(save.game.bag.expiresAt.money, now + POTION_MS);
const sale = await save.sellFish(save.game.inventory.map(f => f.id));
assert.equal(sale.count,2);
assert.equal(sale.earnings, priceOf(plain)*1.25 + priceOf(ordinary.fish));
await save.configureAutoSell({enabled:true,maxRarity:"cosmic"});
const gold = save.game.money;
const auto = await save.beginCast("river");
now += POTION_MS;
const sold = await save.finishCast(auto.id,undefined,100,null,99);
assert.equal(sold.perfectPercent,30);
assert.equal(sold.xp,catchXP(sold.fish)+Math.ceil(catchXP(sold.fish)*.30));
assert.equal(sold.autoSale,priceOf({...auto.fish,boosts:[]}) * 1.25);
assert.equal(sold.discoveryGold, sold.first ? firstCatchGold[sold.fish.rarity] : 0);
assert.equal(save.game.money, gold + sold.autoSale + sold.discoveryGold);
assert.equal(save.game.inventory.length,0);
assert.deepEqual(save.game.bag.expiresAt,{});

// Even a sold target counts. Claim each threshold only once, across documents.
await save.changeSave(s => { s.museum = {}; });
assert.equal(await save.claimExpeditionReward(1),false);
assert.equal(await save.savePlayerProfile("ชาวประมง","turtle"),false);
for (const [i,fish] of expeditionFish.entries()) {
  await save.changeSave(s => save.recordCatch(s,{ ...fish, weight:fish.minWeight, status:"ธรรมดา" }));
  assert.equal(discoveries(save.game.museum),i+1);
  if (![1,3,6].includes(i+1)) continue;
  const before = save.game.money;
  assert.ok(await save.claimExpeditionReward(i+1));
  if (!i) assert.equal(await save.savePlayerProfile("ชาวประมง","turtle"),true);
  assert.equal(await other.claimExpeditionReward(i+1),false);
  assert.equal(other.game.anglerProfile.avatar,"turtle");
  assert.equal(other.game.money,before + (i === 5 ? 125000 : 0));
}
assert.deepEqual(save.game.bag.items,{money:1,xp:1,weight:2,luck:2});
assert.deepEqual(save.game.bag.claimed,[1,3,6]);
await save.changeSave(s => {
  s.rankWallet.tickets = 3;
  s.tackle.ownedRods.push("fiber");
  s.tackle.rod = "fiber";
});
assert.ok(await save.usePotion("luck"));
assert.ok((await save.openRift()).ok);
const rift = await save.beginCast("rift");
now += POTION_MS + 1;
const resumed = await other.beginCast("rift");
assert.equal(resumed.id,rift.id);
assert.deepEqual(resumed.fish.boosts,["luck"]);
assert.equal(resumed.snapshot.luck,65);
assert.deepEqual(activeBoosts(other.game.bag),[]);

// Gear-specific effects, independent of the cached unboosted pools.
const rod = key => rods.find(r => r.id === key);
const lure = key => lures.find(l => l.id === key);
const pool = (r,l,boosts=[],w="river") => fishingPool(w,rod(r),lure(l),null,boosts);
const standard = pool("jade","wood");
const heavy = pool("jade","wood",["weight"]);
assert.equal(standard.draws,1);
assert.equal(heavy.draws,2);
assert.equal(pool("jade","giant",["weight"]).draws,3);
assert.equal(pool("jade","wood").draws,1);
const sequence = [.12,.15,.9];
const sameFirstDraw = sequence.slice(0,2);
assert.ok(drawFish(heavy,() => sequence.shift()).weight > drawFish(standard,() => sameFirstDraw.shift()).weight);
for (const buff of [null,simulationBuff("river",3)]) {
  const odds = boosts => fishingOdds(fishingPool("river",rod("cosmic"),lure("wood"),buff,boosts));
  assert.ok(odds(["luck"]).cosmic > odds([]).cosmic);
}
const shares = (pool,select) => {
  let mass = 0, previous = 0;
  for (const pair of pool.pairs) {
    if (select(pair)) mass += pair.cumulative - previous;
    previous = pair.cumulative;
  }
  return mass;
};
const normal = pool("fiber","wood",[],"rift"), lucky = pool("fiber","wood",["luck"],"rift");
const special = p => p.status !== "ธรรมดา";
assert.ok(shares(lucky,special) > shares(normal,special));
for (const [tier,rate] of Object.entries(fishingOdds(normal)))
  assert.ok(Math.abs(rate - fishingOdds(lucky)[tier]) < 1e-10);
const target = p => expeditionFish.includes(p.fish);
for (const [r,bonus] of [["fiber",3],["phoenix",5]]) {
  const before = pool(r,"wood"), after = pool(r,"shrimp");
  assert.ok(Math.abs(shares(after,target)/shares(before,target) - bonus) < 1e-10);
  assert.ok(Math.abs(shares(after,p => !target(p))-shares(before,p => !target(p))) < 1e-8);
}
const battle = (r,l) => createBattle(expeditionFish[0],{rod:rod(r),lure:lure(l)},() => .5);
const base = battle("bamboo","wood");
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-10);
close(battle("jade","dragonfly").counterWindow, base.counterWindow+.16);
close(battle("jade","dragonfly").greenStart, base.greenStart-.04);
close(battle("fiber","silver").greenStart, base.greenStart-.02);
close(battle("titanium","control").counterWindow, base.counterWindow+.10);
close(battle("titanium","control").greenStart, base.greenStart-.06);
console.log("Timed boosts, purchases, two-tab use, expiry, retries, sales, rift, expedition rewards and four gear sets passed.");

// The giveaway is saved once across tabs and stays redeemed when switched off.
localStorage.setItem("gameData",JSON.stringify({
  money:555,tackle:{rod:"fiber",ownedRods:["bamboo","fiber"],bait:17,
    skins:[{key:"0/rare",tier:"rare",season:0}],skinByRod:{fiber:"0/rare"}},
  bag:{items:{money:3},claimed:[1]},rankWallet:{tickets:2}
}));
assert.equal(await save.claimAdminGift({available:false}),false);
assert.equal(await save.claimAdminGift({available:"false",season:0}),false);
const gift = {available:true,season:0};
const claims = await Promise.all([save.claimAdminGift(gift),other.claimAdminGift(gift)]);
assert.deepEqual(claims.sort(),[false,true]);
save.refreshGame();
const granted = save.game;
assert.equal(granted.tackle.ownedRods.length,14);
assert.equal(granted.tackle.ownedLures.length,15);
assert.equal(granted.tackle.ownedMods.length,12);
assert.equal(granted.tackle.rod,"fiber");
assert.equal(granted.tackle.skinByRod.fiber,"0/rare");
assert.equal(granted.tackle.skins.length,6);
assert.equal(granted.tackle.bait,11127);
assert.equal(granted.rankWallet.tickets,5);
assert.ok(granted.rankWallet.pearl);
assert.equal(granted.money,125555);
assert.deepEqual(granted.bag.items,{money:1003,xp:1000,weight:1002,luck:1002});
assert.equal(granted.adminGift.potionQuantity,1000);
assert.equal(save.adminGiftPending(),false);
assert.deepEqual(granted.bag.claimed,[1,3,6]);
assert.equal(granted.season.rp,0);
assert.deepEqual(granted.museum,{});
assert.deepEqual(granted.rankWallet.history,[]);
assert.ok(await save.savePlayerProfile("พิเศษ","tide"));
assert.ok(await save.usePotion("xp"));
assert.equal(await save.claimAdminGift({available:false}),false);
assert.equal(await save.claimAdminGift({...gift,season:1}),false);
other.refreshGame();
assert.equal(other.game.anglerProfile.avatar,"tide");
assert.equal(other.game.tackle.bait,11127);
assert.equal(other.game.bag.items.xp,999);
assert.equal(other.game.rankWallet.tickets,5);
// A previously redeemed save is entitled to 999 extra bottles per type,
// even if its original bottles have all been consumed. Never re-grant gear.
localStorage.setItem("gameData",JSON.stringify({
  money:321, tackle:{bait:17}, bag:{items:{xp:2},claimed:[1,3,6]},
  rankWallet:{tickets:2}, adminGift:{received:true,receivedAt:now-1000,season:0,portraits:["tide"]}
}));
save.refreshGame();
assert.equal(save.adminGiftPending(),true);
assert.equal(await save.claimAdminGift({available:false}),false);
const topups = await Promise.all([save.claimAdminGift(gift),other.claimAdminGift(gift)]);
assert.deepEqual(topups.sort(),[false,true]);
save.refreshGame();
assert.deepEqual(save.game.bag.items,{money:999,xp:1001,weight:999,luck:999});
assert.deepEqual(save.game.adminGift.portraits,["tide"]);
assert.equal(save.game.adminGift.potionQuantity,1000);
assert.equal(save.game.money,321);
assert.equal(save.game.tackle.bait,17);
assert.equal(save.game.rankWallet.tickets,2);
assert.equal(save.adminGiftPending(),false);
assert.equal(await save.claimAdminGift({...gift,season:1}),false);
// A save already credited with ten bottles only gets the remaining 990.
localStorage.setItem("gameData",JSON.stringify({
  money:321,tackle:{bait:17},bag:{items:{xp:2},claimed:[1,3,6]},
  rankWallet:{tickets:2},adminGift:{received:true,receivedAt:now-1000,season:0,potionQuantity:10,portraits:["tide"]}
}));
save.refreshGame();
assert.equal(await save.claimAdminGift(gift),true);
assert.deepEqual(save.game.bag.items,{money:990,xp:992,weight:990,luck:990});
assert.equal(save.game.adminGift.potionQuantity,1000);
assert.equal(await other.claimAdminGift(gift),false);
assert.equal(other.game.money,321);
assert.equal(other.game.rankWallet.tickets,2);
console.log("PASS 1000-bottle admin gift, potion-only legacy top-up, tab races, switch-off and no refills");
