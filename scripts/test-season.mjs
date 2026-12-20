import "./test-online.mjs";
import assert from "node:assert/strict";
import {
  SEASON_MS, creditCatch, missions, podium, POSEIDON_MIN_RP, rankStage, rankStarMilestones, readRankWallet,
  readSeason, rewardFor, historyReward, seasonEnd, seasonId, seasonLabel, seasonStart,
  settleSeason, standing, tiers
} from "../js/rank-season.js";
import { equipped, readTackle, skinRod } from "../js/equipment.js";
import { riftOpen, RIFT_ATTEMPTS, RIFT_COST, RIFT_DURATION } from "../js/rift.js";
import { cleanPlayerName, readPlayerProfile, portraits, canWearPortrait, frames, canWearFrame } from "../js/profiles.js";
import { rarityKeys } from "../js/locations.js";
import { rarityLabel } from "../js/art.js";
import { firstCatchGold, priceOf } from "../js/economy.js";

let checks = 0;
function check(name, run) {
  run();
  checks++;
  console.log("PASS", name);
}
function stateAt(id = 0) {
  const state = { money:1500, tackle:readTackle() };
  settleSeason(state,seasonStart(id));
  return state;
}

check("every tier uses a distinct pixel emblem and has a museum frame", () => {
  assert.deepEqual(frames.map(f => f.id),rarityKeys);
  const crests = new Set();
  const state = { museum:{} };
  for (const {id,goal} of frames) {
    const banner = rarityLabel(id);
    assert.match(banner,/shape-rendering="crispEdges"/);
    crests.add(banner.match(/<svg.*<\/svg>/)[0]);
    if (goal) {
      state.museum = Object.fromEntries(Array.from({length:goal-1},(_,i) => [i,{count:100}]));
      assert.ok(!canWearFrame(state,id));
      state.museum.last = {count:1};
    }
    assert.ok(canWearFrame(state,id));
  }
  assert.equal(crests.size,rarityKeys.length);
  assert.equal(rarityLabel("../unknown"),rarityLabel("common"));
});

check("profile unlocks follow permanent rewards and reject invalid or unearned choices", () => {
  const state = { ...stateAt(), bag:{claimed:[]}, museum:{} };
  const allowed = id => canWearPortrait(state,portraits.find(p => p.id === id));
  assert.equal(portraits.filter(p => allowed(p.id)).length,4);
  for (const avatar of ["tide","octopus","unknown","../art"]) {
    assert.deepEqual(readPlayerProfile({name:"  ปลา   สวย ",avatar},state),{name:"ปลา สวย",avatar:"angler"});
  }
  state.completedDockQuests = 1;
  assert.ok(allowed("octopus"));
  state.bag.claimed.push(1);
  assert.ok(allowed("turtle"));
  state.museum = Object.fromEntries(Array.from({length:10},(_,i) => [i,{count:1}]));
  assert.ok(allowed("otter"));
  state.rankWallet.history.push({rank:"Bronze"});
  assert.ok(allowed("captain") && !allowed("koi"));
  state.rankWallet.history.push({rank:"Gold"});
  assert.ok(allowed("koi") && !allowed("tide"));
  assert.equal(cleanPlayerName("  \u200b\u200d   "),"");
  assert.equal(cleanPlayerName("ปิ".repeat(20)),"ปิ".repeat(20));
  assert.equal(cleanPlayerName("ปิ".repeat(21)),"");
});

check("UTC season boundaries and year labels", () => {
  assert.equal(seasonId(seasonStart(0)-1),-1);
  assert.equal(seasonId(seasonStart(0)),0);
  assert.equal(seasonId(seasonEnd(0)-1),0);
  assert.equal(seasonId(seasonEnd(0)),1);
  assert.equal(seasonStart(1)-seasonStart(0),SEASON_MS);
  assert.equal(seasonLabel(0),"2026 · S01");
  assert.equal(seasonLabel(1),"2026 · S02");
  assert.equal(seasonLabel(2),"2027 · S01");
});

check("rank thresholds and the three Top 100 reward brackets", () => {
  for (let i=0;i<tiers.length;i++) {
    assert.equal(rewardFor(tiers[i].min,0),tiers[i]);
    if (i) assert.equal(rewardFor(tiers[i].min-1,0),tiers[i-1]);
  }
  for (const [place,index] of [[1,0],[5,0],[6,1],[20,1],[21,2],[100,2]])
    assert.equal(rewardFor(POSEIDON_MIN_RP,place),podium[index]);
  assert.equal(rewardFor(4999,1).name,"Master");
  assert.equal(rewardFor(5000,1).name,"Grandmaster");
  assert.equal(rewardFor(POSEIDON_MIN_RP,101).name,"Grandmaster");
  assert.equal(rewardFor(POSEIDON_MIN_RP,0).name,"Grandmaster");
});

check("normal ranks have gold RP stars; Poseidon rainbow stars only track placements", () => {
  assert.deepEqual(rankStarMilestones("Bronze"),[0,100,200]);
  assert.deepEqual(rankStarMilestones("Master"),[3500,3800,4100,4400,4700]);
  assert.deepEqual(rankStarMilestones("Grandmaster"),[5000,5200,5400,5600,5800]);
  assert.deepEqual(rankStarMilestones("Poseidon"),[]);
  assert.equal(rankStage(5400,0).stars,3);
  assert.equal(rankStage(5800,0).stars,5);
  assert.equal(rankStage(5999,1).name,"Grandmaster");
  assert.equal(rankStage(6000,101).name,"Grandmaster");
  assert.equal(rankStage(6000,100).name,"Poseidon");
  for (const [place,stars] of [[1,3],[5,3],[6,2],[20,2],[21,1],[100,1]]) {
    assert.equal(rankStage(6000,place).stars,stars);
    assert.equal(rankStage(9000,place).stars,stars);
    assert.equal(rankStage(6000,place).nextRP,null);
  }
  assert.equal(rankStage(7500,100).nextPlace,20);
  assert.equal(rankStage(7500,20).nextPlace,5);
  assert.equal(rankStage(7500,5).nextPlace,null);
  assert.equal(rankStage(9000,101).name,"Grandmaster");
  assert.deepEqual(Object.values(skinRod),["fiber","titanium","dragon","abyss","celestial","cosmic"]);
});

check("only server entries populate the shared board and cutoff", () => {
  const season = stateAt().season;
  assert.equal(standing(season).board.length,0);
  Object.assign(season,{landed:1,rp:6500});
  const online = {board:[{name:"Fisher",rp:6700}],place:101,cutoff:6600};
  assert.deepEqual(standing(season,online).board,online.board);
  assert.equal(standing(season,online).reward.name,"Grandmaster");
  assert.equal(standing(season,online).needed,101);
  assert.equal(standing(season,{...online,place:100}).reward.name,"Poseidon");
});

check("all six missions credit once and only on the crossing catch", () => {
  const season = stateAt().season;
  let direct=0, bonus=0;
  for (let i=0;i<500;i++) {
    const fish = {name:"species-"+i%5,rarity:i<10 ? "epic" : i<30 ? "rare" : "common",status:"ธรรมดา"};
    const result = creditCatch(season,fish,seasonStart(0)+i+1);
    direct += result.direct;
    bonus += result.bonus;
  }
  assert.equal(bonus,missions.reduce((sum,mission) => sum+mission.rp,0));
  assert.equal(bonus,1200);
  assert.equal(direct,2550);
  assert.equal(season.rp,3750);
  assert.equal(season.landed,500);
  assert.equal(season.rare,30);
  assert.equal(season.epic,10);
  assert.equal(season.species.length,5);
  const extra=creditCatch(season,{name:"species-6",rarity:"cosmic",status:"สายรุ้ง"},seasonStart(0)+501);
  assert.equal(extra.direct,51);
  assert.equal(extra.bonus,0);
  assert.equal(season.rp,3801);
});

check("season cutoff awards once, preserves accrued tickets and skips inactive seasons", () => {
  const state=stateAt();
  Object.assign(state.season,{landed:1,rp:20000,reachedAt:seasonStart(0)+1});
  state.rankWallet.tickets=2;
  settleSeason(state,seasonEnd(0)-1);
  assert.equal(state.money,1500);
  settleSeason(state,seasonEnd(0));
  assert.equal(state.money,1001500);
  assert.equal(state.tackle.bait,2010);
  assert.equal(state.rankWallet.tickets,5);
  assert.equal(state.rankWallet.history.length,1);
  assert.equal(state.rankWallet.history[0].place,1);
  assert.deepEqual(state.tackle.skins,[{key:"0/cosmic",tier:"cosmic",season:0,rodId:"cosmic"}]);
  const settled=structuredClone(state);
  settleSeason(state,seasonEnd(0));
  assert.deepEqual(state,settled);
  settleSeason(state,seasonEnd(5));
  assert.equal(state.season.id,6);
  assert.equal(state.money,settled.money);
  assert.equal(state.rankWallet.history.length,1);
  assert.equal(state.rankWallet.tickets,5);
  // A stored payout receipt must also prevent an old season record from
  // granting the same currency, tickets or skin shards again.
  state.season={...state.season,id:0,landed:1,rp:20000};
  settleSeason(state,seasonEnd(5));
  assert.equal(state.money,settled.money);
  assert.equal(state.rankWallet.tickets,5);
  assert.equal(state.rankWallet.shards,0);
});

check("offline settlement agrees with closing online; duplicate skins convert once", () => {
  const online=stateAt();
  Object.assign(online.season,{landed:1,rp:6000,reachedAt:seasonStart(0)+1});
  const offline=structuredClone(online);
  settleSeason(online,seasonEnd(0));
  settleSeason(offline,seasonEnd(8));
  assert.deepEqual(offline.rankWallet,online.rankWallet);
  assert.deepEqual(offline.tackle,online.tackle);
  assert.equal(offline.money,online.money);
  const duplicate=stateAt();
  Object.assign(duplicate.season,{landed:1,rp:2500,reachedAt:seasonStart(0)+1});
  duplicate.tackle.skins.push({key:"0/rare",tier:"rare",season:0});
  settleSeason(duplicate,seasonEnd(0));
  assert.equal(duplicate.rankWallet.shards,1);
  assert.equal(duplicate.tackle.skins.length,1);
  settleSeason(duplicate,seasonEnd(0)+1);
  assert.equal(duplicate.rankWallet.shards,1);
});

check("partial guest save fields cannot create invalid balances or crash ranking", () => {
  assert.deepEqual(readRankWallet(),{tickets:0,shards:0,pearl:false,history:[]});
  assert.deepEqual(readRankWallet({tickets:null,shards:-3,history:{}}),readRankWallet());
  assert.equal(readRankWallet({tickets:Infinity}).tickets,0);
  assert.equal(readSeason({id:NaN}),null);
  const season=readSeason({id:0,rp:100,landed:2,rare:9,epic:7,species:["one","one",null]});
  assert.equal(season.rare,2);
  assert.equal(season.epic,2);
  assert.deepEqual(season.species,["one"]);
  assert.equal(standing(season,seasonStart(0)+1).reward.name,"Bronze");
  const history=readRankWallet({history:[{id:0,rp:100,place:1},{id:0,rp:20000,place:1}]}).history;
  assert.equal(history.length,1);
});

check("legacy Poseidon receipts keep their actual payout after the new 6,000 RP gate", () => {
  const old = {id:0,rp:5500,place:5,rank:"Poseidon"};
  const record = readRankWallet({history:[old]}).history[0];
  assert.equal(record.rank,"Poseidon");
  assert.equal(historyReward(record).skin,"cosmic");
  assert.equal(rewardFor(5500,5).name,"Grandmaster");
});

check("skin normalization deduplicates ownership and removes invalid rod mappings", () => {
  const skin={key:"0/rare",tier:"rare",season:0};
  const tackle=readTackle({
    skins:[skin,{...skin},{key:"0/unknown",tier:"unknown",season:0},{key:"wrong",tier:"cosmic",season:0}],
    skinByRod:{bamboo:"0/rare",cosmic:"0/rare",fiber:"0/rare"},ownedRods:["bamboo","fiber"]
  });
  assert.deepEqual(tackle.skins,[{...skin,rodId:"fiber"}]);
  assert.deepEqual(tackle.skinByRod,{fiber:"0/rare"});
  assert.equal(equipped(tackle).rod.luck,0);
  assert.equal(equipped({...tackle,rod:"fiber"}).rod.luck,7);
  assert.equal(equipped({...tackle,rod:"cosmic"}).rod.skin,undefined);
});

// The real save module, two document sessions, and a shared serial lock.
// This covers the receipts that the UI uses, including an actual reload of
// save.js rather than crediting a detached season object only.
let now=seasonStart(0)+1000;
Date.now=()=>now;
const saved=new Map();
globalThis.localStorage={
  getItem:key=>saved.get(key)??null,
  setItem:(key,value)=>saved.set(key,String(value)),
  removeItem:key=>saved.delete(key)
};
globalThis.window={addEventListener(){}};
globalThis.document={dispatchEvent(){}};
let lock=Promise.resolve();
Object.defineProperty(globalThis,"navigator",{configurable:true,value:{locks:{request(_name,change){
  const result=lock.then(change);
  lock=result.catch(()=>{});
  return result;
}}}});
const save=await import("../js/save.js");
await save.saveReady;
const other=await import("../js/save.js?season-test-other-document");
await other.saveReady;
const fresh=JSON.parse(localStorage.getItem("gameData"));
async function reset(edit=()=>{}) {
  now=seasonStart(0)+1000;
  localStorage.setItem("gameData",JSON.stringify(fresh));
  await save.changeSave(state=>edit(state));
}
async function asyncCheck(name,run) {
  await run();
  checks++;
  console.log("PASS",name);
}

await asyncCheck("old admin receipts unlock frames without another offer or payout",async()=>{
  await reset();
  assert.equal(await save.savePlayerProfile("ปลา","cat","cosmic"),false);
  assert.equal(await save.savePlayerProfile("ปลา","cat","common"),true);
  await save.changeSave(state=>{state.adminGift={received:true,season:0,receivedAt:now,potionQuantity:1000};});
  const before=JSON.parse(localStorage.getItem("gameData"));
  assert.equal(save.adminGiftPending(),false);
  assert.equal(await save.claimAdminGift({available:false,season:0}),false);
  for (const {id} of frames) assert.equal(await save.savePlayerProfile("ปลา","cat",id),true);
  assert.equal(await other.savePlayerProfile("คลื่น","cat"),true);
  assert.equal(other.game.anglerProfile.frame,"cosmic");
  assert.equal(await save.savePlayerProfile("ปลา","cat","../other"),false);
  assert.equal(await save.savePlayerProfile("ปลา","cat",""),true);
  const after=JSON.parse(localStorage.getItem("gameData"));
  assert.deepEqual(after.anglerProfile,{name:"ปลา",avatar:"cat"});
  assert.deepEqual(after,{...before,anglerProfile:after.anglerProfile});
  await reset(state=>{state.adminGift={received:true};});
  assert.equal(await save.savePlayerProfile("ปลา","cat","cosmic"),true);
});

await asyncCheck("paid catch and retry earn RP once, including automatic sales",async()=>{
  await reset(state=>{state.tackle.bait=20;state.autoSell={enabled:true,maxRarity:"cosmic"};});
  const attempt=await save.beginCast("river");
  assert.equal(save.game.season.rp,0);
  assert.equal(await save.escapeCast(attempt.id),true);
  const retry=await save.beginCast("river",attempt.fish);
  assert.deepEqual(retry.fish,attempt.fish);
  assert.equal(save.game.season.rp,0);
  let callbacks=0;
  const result=await save.finishCast(retry.id,()=>++callbacks);
  assert.ok(result.rank.direct>0);
  assert.equal(save.game.season.rp,result.rank.direct+result.rank.bonus);
  assert.equal(save.game.inventory.length,0);
  assert.equal(result.autoSale,priceOf(result.fish));
  assert.equal(save.game.totalCasts.value,1);
  assert.equal(save.game.museum[result.fish.name].count,1);
  assert.ok(save.game.currentXP>0 || save.game.currentLevel>1);
  const earned=save.game.season.rp;
  assert.equal(await save.finishCast(retry.id,()=>++callbacks),null);
  assert.equal(await other.finishCast(retry.id),null);
  assert.equal(save.game.season.rp,earned);
  assert.equal(callbacks,1);
});

await asyncCheck("simultaneous season rollover settles once and a boundary catch earns the new season",async()=>{
  await reset(state=>{
    Object.assign(state.season,{landed:1,rp:6000,reachedAt:now});
    state.tackle.bait=20;
  });
  const attempt=await save.beginCast("river");
  const closing=structuredClone(save.game);
  settleSeason(closing,seasonEnd(0));
  now=seasonEnd(0);
  await Promise.all([save.changeSave(()=>{}),other.changeSave(()=>{})]);
  assert.equal(other.game.money,closing.money);
  assert.equal(other.game.rankWallet.history.length,1);
  const result=await save.finishCast(attempt.id);
  assert.equal(save.game.season.id,1);
  assert.equal(save.game.season.landed,1);
  assert.equal(save.game.season.rp,result.rank.direct+result.rank.bonus);
  assert.equal(save.game.rankWallet.history[0].rp,6000);
  assert.equal(await save.finishCast(attempt.id),null);
  assert.equal(save.game.rankWallet.history.length,1);
});

function readyRift(state,tickets=3) {
  state.tackle.ownedRods=["bamboo","cosmic"];
  state.tackle.rod="cosmic";
  state.tackle.bait=0;
  state.rankWallet.tickets=tickets;
}
await asyncCheck("rift entry validates gear and tickets, charges once across documents",async()=>{
  await reset(state=>{state.rankWallet.tickets=3;});
  assert.deepEqual(await save.openRift(),{error:"range"});
  assert.equal(save.game.rankWallet.tickets,3);
  await save.changeSave(state=>readyRift(state,2));
  assert.deepEqual(await save.openRift(),{error:"tickets"});
  assert.equal(save.game.rankWallet.tickets,2);
  await save.changeSave(state=>readyRift(state));
  const results=await Promise.all([save.openRift(),other.openRift()]);
  assert.deepEqual(results,[{ok:true},{ok:true,resumed:true}]);
  assert.equal(other.game.rankWallet.tickets,0);
  assert.equal(other.game.rift.left,RIFT_ATTEMPTS);
  assert.equal(other.game.rift.expiresAt,now+RIFT_DURATION);
  // Imported/partial wallets cannot accidentally pass an undefined balance.
  await reset(readyRift);
  const partial=JSON.parse(localStorage.getItem("gameData"));
  partial.rankWallet={};
  localStorage.setItem("gameData",JSON.stringify(partial));
  assert.deepEqual(await save.openRift(),{error:"tickets"});
});

await asyncCheck("rift active receipts survive reloads and cannot duplicate catches",async()=>{
  await reset(readyRift);
  await save.openRift();
  const attempt=await save.beginCast("rift");
  assert.equal(attempt.cost,0);
  assert.equal(save.game.rift.left,9);
  const resumed=await other.beginCast("rift");
  assert.equal(resumed.id,attempt.id);
  assert.deepEqual(resumed.fish,attempt.fish);
  assert.deepEqual(resumed.snapshot,attempt.snapshot);
  assert.equal(other.game.rift.left,9);
  assert.equal(other.game.tackle.bait,0);
  const before=save.game.money;
  const results=await Promise.all([save.finishCast(attempt.id),other.finishCast(attempt.id)]);
  assert.equal(results.filter(Boolean).length,1);
  assert.equal(other.game.money,before+firstCatchGold[attempt.fish.rarity]);
  assert.equal(other.game.totalCasts.value,1);
  assert.equal(other.game.inventory.length,1);
  assert.equal(other.game.season.rp,0);
  assert.equal(other.game.season.landed,0);
  assert.equal(other.game.rift.attempt,null);
  assert.equal(results.find(Boolean).rank,null);
});

await asyncCheck("pre-update rift fight, retry and sale retain the paid weight and old price",async()=>{
  await reset(readyRift);
  await save.openRift();
  await save.beginCast("rift");
  const legacy = JSON.parse(localStorage.getItem("gameData"));
  const {fish,rod} = legacy.rift.attempt;
  delete fish.weightVersion;
  Object.assign(fish,{name:"ซีลาแคนท์โอปอลจักรวาล",rarity:"cosmic",status:"สายรุ้ง",weight:65000});
  rod.max = 166650;
  localStorage.setItem("gameData",JSON.stringify(legacy));
  const resumed = await other.beginCast("rift");
  assert.equal(resumed.id,legacy.rift.attempt.id);
  assert.equal(resumed.fish.weight,65000);
  assert.equal(other.game.rift.left,9);
  await other.escapeCast(resumed.id,92);
  const retry = await save.beginCast("rift",{...resumed.fish,hp:92});
  assert.equal(retry.rod.max,166650);
  assert.equal(save.game.rift.left,8);
  assert.ok(await other.finishCast(retry.id));
  const stored = other.game.inventory.at(-1);
  assert.equal(stored.weight,65000);
  assert.equal((await save.sellFish([stored.id])).earnings,5 * 65000 ** .85);
  assert.equal((await save.beginCast("rift")).fish.weightVersion,2);
});

await asyncCheck("partial rift saves preserve paid chances and discard unusable receipts",async()=>{
  await reset(readyRift);
  await save.openRift();
  const base=JSON.parse(localStorage.getItem("gameData"));
  base.rift={expiresAt:now+RIFT_DURATION,left:4,attempt:{phase:"active"}};
  localStorage.setItem("gameData",JSON.stringify(base));
  save.refreshGame();
  assert.equal(save.game.rift.attempt,null);
  assert.equal(save.game.rift.left,4);
  assert.deepEqual(await save.openRift(),{ok:true,resumed:true});
  assert.equal(save.game.rankWallet.tickets,0);
  assert.ok((await save.beginCast("rift")).fish);
  assert.equal(save.game.rift.left,3);
  const valid=JSON.parse(localStorage.getItem("gameData"));
  for (const damage of [
    run=>delete run.left,
    run=>{run.left=-1;},run=>{run.left=11;},run=>{run.left=1.5;},
    run=>{run.expiresAt=null;},run=>{run.expiresAt="tomorrow";}
  ]) {
    const broken=structuredClone(valid);
    damage(broken.rift);
    localStorage.setItem("gameData",JSON.stringify(broken));
    save.refreshGame();
    assert.equal(save.game.rift,null);
    assert.equal(save.game.rankWallet.tickets,0);
  }
  for (const damage of [
    attempt=>delete attempt.fish,
    attempt=>{attempt.fish.location="river";},
    attempt=>{attempt.fish.rarity="common";},
    attempt=>{attempt.fish.weight=-1;},
    attempt=>{attempt.fish.barSpeed=null;},
    attempt=>{attempt.rod.id="missing";},
    attempt=>delete attempt.lure,
    attempt=>{attempt.rod.skin={tier:"invalid"};}
  ]) {
    const broken=structuredClone(valid);
    damage(broken.rift.attempt);
    localStorage.setItem("gameData",JSON.stringify(broken));
    save.refreshGame();
    assert.equal(save.game.rift.attempt,null);
    assert.equal(save.game.rift.left,3);
    assert.equal(save.game.rankWallet.tickets,0);
  }
});

await asyncCheck("a skinned rift receipt retains its original gear after reload and a gear change",async()=>{
  await reset(state=>{
    readyRift(state);
    state.tackle.skins=[{key:"0/cosmic",tier:"cosmic",season:0,rodId:"cosmic"}];
    state.tackle.skinByRod={cosmic:"0/cosmic"};
    state.tackle.ownedMods=["standard","guide"];
    state.tackle.mod="guide";
  });
  await save.openRift();
  const cast=await save.beginCast("rift");
  assert.equal(cast.rod.luck,1012);
  assert.equal(cast.snapshot.skin,"0/cosmic");
  await save.equipSkin("cosmic",null);
  await save.equipItems({rod:"bamboo",mod:"standard"});
  const resumed=await other.beginCast("rift");
  assert.equal(resumed.mod.id,"guide");
  assert.equal(resumed.id,cast.id);
  assert.deepEqual(resumed.rod,cast.rod);
  assert.deepEqual(resumed.snapshot,cast.snapshot);
  assert.ok(await other.finishCast(cast.id));
});

await asyncCheck("rift retries spend one attempt and retain the exact specimen",async()=>{
  await reset(readyRift);
  await save.openRift();
  const attempt=await save.beginCast("rift");
  assert.equal(await save.escapeCast(attempt.id),true);
  const retry=await other.beginCast("rift",attempt.fish);
  assert.notEqual(retry.id,attempt.id);
  assert.deepEqual(retry.fish,attempt.fish);
  assert.deepEqual(retry.snapshot,attempt.snapshot);
  assert.equal(other.game.rift.left,8);
  assert.equal(other.game.tackle.bait,0);
  assert.equal(await save.finishCast(attempt.id),null);
  assert.ok(await save.finishCast(retry.id));
  assert.equal(await other.finishCast(retry.id),null);
});

await asyncCheck("the tenth rift cast can resume and land; the next cast is blocked",async()=>{
  await reset(readyRift);
  await save.openRift();
  for (let i=0;i<RIFT_ATTEMPTS-1;i++) {
    const attempt=await save.beginCast("rift");
    assert.ok(await save.finishCast(attempt.id));
  }
  const last=await save.beginCast("rift");
  assert.equal(save.game.rift.left,0);
  assert.equal(riftOpen(save.game.rift),true);
  const resumed=await other.beginCast("rift");
  assert.equal(resumed.id,last.id);
  assert.equal(other.game.rift.left,0);
  assert.ok(await other.finishCast(last.id));
  assert.equal(other.game.totalCasts.value,10);
  assert.equal(other.game.season.rp,0);
  assert.equal(riftOpen(other.game.rift),false);
  assert.deepEqual(await save.beginCast("rift"),{error:"closed"});
  assert.deepEqual(await save.openRift(),{error:"tickets"});
});

await asyncCheck("the last escaped attempt closes the run and expiry rejects a pending catch",async()=>{
  await reset(readyRift);
  await save.openRift();
  for (let i=0;i<RIFT_ATTEMPTS;i++) {
    const attempt=await save.beginCast("rift");
    assert.equal(await save.escapeCast(attempt.id),true);
  }
  assert.equal(save.game.rift.left,0);
  assert.equal(riftOpen(save.game.rift),false);
  assert.deepEqual(await save.beginCast("rift",save.game.rift.attempt.fish),{error:"closed"});
  await reset(readyRift);
  await save.openRift();
  const pending=await save.beginCast("rift");
  now=save.game.rift.expiresAt;
  assert.equal(riftOpen(save.game.rift),false);
  assert.equal(await other.finishCast(pending.id),null);
  assert.equal(other.game.totalCasts.value,0);
  assert.equal(other.game.rankWallet.tickets,0);
  assert.deepEqual(await save.beginCast("rift"),{error:"closed"});
});

await asyncCheck("skin ownership and pearl exchange preserve single reward semantics",async()=>{
  await reset(state=>{
    state.tackle.ownedRods=["bamboo","fiber","cosmic"];
    state.tackle.rod="fiber";
    state.tackle.skins=[{key:"0/rare",tier:"rare",season:0,rodId:"fiber"}];
    state.rankWallet.shards=3;
  });
  assert.equal(await save.equipSkin("cosmic","0/rare"),false);
  assert.equal(await save.equipSkin("bamboo","0/cosmic"),false);
  assert.equal(await save.equipSkin("bamboo","0/rare"),false);
  assert.equal(await save.equipSkin("fiber","0/rare"),true);
  assert.equal(save.game.tackle.skinByRod.fiber,"0/rare");
  assert.equal(await save.equipSkin("fiber",null),true);
  assert.equal(save.game.tackle.skinByRod.fiber,undefined);
  assert.deepEqual(await Promise.all([save.redeemPearl(),other.redeemPearl()]),[true,false]);
  assert.equal(other.game.rankWallet.shards,0);
  assert.equal(other.game.rankWallet.pearl,true);
  assert.equal(RIFT_COST,3);
});

console.log(`${checks} season, reward, ticket and receipt regression groups passed.`);
