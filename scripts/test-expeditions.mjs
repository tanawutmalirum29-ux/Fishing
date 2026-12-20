import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readTackle, equipped, rodStats } from "../js/equipment.js";
import { festivalAt, guardians, claimRound, readVoyage, findChest, buyUpgrade, openChest, completeChallenge } from "../js/expeditions.js";
import { islandView } from "../js/island.js";
import { fishStatuses } from "../js/fish-rules.js";
import { FishingBoard } from "../worker/board.js";
import { advanceBattle, rankedBattle, setPull } from "../js/battle.js";

const thai = date => Date.parse("2026-"+date+"+07:00");
assert.equal(festivalAt(thai("04-09T23:59:59")),-1);
assert.equal(festivalAt(thai("04-10T00:00:00")),0);
assert.equal(festivalAt(thai("04-17T23:59:59")),0);
assert.equal(festivalAt(thai("04-18T00:00:00")),-1);
assert.equal(festivalAt(thai("10-31T23:59:59")),1);
assert.equal(festivalAt(thai("12-20T00:00:00")),2);
const now = thai("04-10T10:00:00");
const state = {money:0,museum:{},voyage:readVoyage(),tackle:readTackle()};
assert.ok(!buyUpgrade(state,"rod","bamboo",0));
assert.ok(!findChest(state,()=>.15));
assert.ok(findChest(state,()=>.149));
assert.deepEqual(openChest(state,0,()=>0),{gold:100,ore:1,skin:true});
assert.equal(openChest(state,0),null);
state.money = 1e6;
state.voyage.ore = 70;
assert.equal(buyUpgrade(state,"rod","fiber",0),false);
for (let step=0;step<10;step++) {
  assert.ok(buyUpgrade(state,"rod","bamboo",step));
  assert.ok(!buyUpgrade(state,"rod","bamboo",step));
}
assert.equal(rodStats(equipped(state.tackle).rod).power,20);
assert.equal(equipped(readTackle({forge:{bamboo:11}})).rod.level,undefined);
assert.ok(!buyUpgrade(state,"rod","bamboo",10));
assert.equal(state.voyage.ore,15);
assert.equal(completeChallenge(state,"trip",0,now),"");
assert.ok(!completeChallenge(state,"event",1,now));
assert.ok(completeChallenge(state,"event",0,now));
assert.ok(completeChallenge(state,"event",0,now));
assert.equal(state.voyage.chests,2);
for (let i=0;i<3;i++) {
  assert.ok(buyUpgrade(state,"boat",null,i));
  assert.ok(!buyUpgrade(state,"boat",null,i));
  assert.ok(completeChallenge(state,"trip",i,now));
}
assert.equal(state.voyage.chests,11);
completeChallenge(state,"trip",0,now);
assert.equal(state.voyage.chests,11);
completeChallenge(state,"trip",0,now+86400000);
assert.equal(state.voyage.chests,12);
for (const [i,boss] of guardians.entries()) {
  assert.ok(!completeChallenge(state,"boss",i,now));
  state.museum[boss.fish.name] = {count:boss.goal};
  const before = state.money;
  completeChallenge(state,"boss",i,now);
  completeChallenge(state,"boss",i,now);
  assert.equal(state.money,before+boss.gold);
}
assert.deepEqual(state.voyage,readVoyage(state.voyage));
const pieces = [{type:"hut",x:40,y:140},{type:"bridge",x:153,y:120}];
assert.deepEqual(islandView({decor:[...pieces,{type:"unknown",x:50,y:142},{type:"hut",x:40,y:-1}]}).decor,pieces);
console.log("PASS forge caps, ships, calendar, loot, decorations and map rewards");

const db = new DatabaseSync(":memory:");
const sql = {exec(q,...args) {
  const rows = db.prepare(q).all(...args);
  return {toArray:()=>rows};
}};
const board = new FishingBoard(sql);
const rooms=board.rooms;
const guest = "guest-only", friend = "other";
const act = (op,key,extra={})=>board.submit("friends",key,{op,...extra},now);
const old = act("publish",guest);
const peer = act("publish",friend);
act("invite",guest,{target:peer.code});
act("accept",friend,{target:old.code});
const account="account/example";
assert.ok(act("list",account,{scoreOwner:guest}).migratable);
assert.equal(act("migrate",account,{scoreOwner:guest}).code,old.code);
assert.deepEqual(act("list",guest),{code:null});
assert.equal(act("list",account,{scoreOwner:"different-device"}).players.length,2);
assert.ok(act("migrate",account,{scoreOwner:friend}).error);
assert.equal(act("list",friend).code,peer.code);
console.log("PASS guest migration keeps invite code, friendships and separate device scores");

const created=rooms.join(guest,{op:"create",name:"หนึ่ง"},now);
const {code}=created;
const a = rooms.connect(code,created.token,now);
assert.equal(rooms.connect(code,created.token,now),null);
assert.equal(rooms.connect(code,undefined,now),null);
const join=(id,t=now)=>rooms.join(id,{op:"join",code,name:"ผู้เล่น"},t);
const b=rooms.connect(code,join(friend).token,now);
for (let i=0;i<6;i++) assert.ok(join("g"+i).token);
assert.equal(join("overflow").error,"full");
const online=new Set([a.id,b.id]);
const room=rooms.read(code,now);
assert.equal(rooms.action(room,b.id,"start",online,now),false);
assert.equal(rooms.action(room,a.id,"start",new Set([a.id]),now),false);
assert.ok(rooms.action(room,a.id,"start",online,now));
assert.equal(join("late").error,"started");
assert.equal(rooms.connect(code,join(guest).token,now).id,a.id);
assert.equal(room.end-now,300000);
assert.equal(room.hp,240);
assert.equal(room.members.length,2);
const view=rooms.view(room,now);
assert.ok(!JSON.stringify(view).includes(guest));
assert.ok(!JSON.stringify(view).includes('"token"'));
assert.equal(rooms.atCast("absent",code,now),undefined);
assert.equal(rooms.atCast(guest,code,room.end),undefined);
const gear = {rod:"bamboo",lure:"wood",mod:"standard",level:8,water:"river",room:code};
const {ticket} = board.submit("cast",guest,gear,now+100);
assert.equal(ticket.room,code);
assert.equal(equipped(ticket.gear).rod.level,8);
const battle=rankedBattle(ticket,equipped(ticket.gear));
while (!battle.outcome && battle.time<100) {
  setPull(battle,battle.move==="dead" || !["warning","rush"].includes(battle.move) &&
    battle.tension<(battle.holding ? .77 : .48));
  advanceBattle(battle,.05);
}
assert.equal(battle.outcome,"caught");
const land = proof=>board.submit("land",guest,{proof},now+110000);
assert.equal(land({...battle.proof,inputs:[]}).error,"battle");
assert.equal(rooms.read(code,now).hp,240);
assert.equal(land(battle.proof).credit.room,code);
land(battle.proof);
const scored = rooms.read(code,now+120000);
assert.equal(scored.members[0].caught,1);
assert.equal(scored.hp,240-scored.members[0].score);
assert.equal(rooms.land(guest,ticket,room.end),undefined);
const beat = room.end-4000;
assert.ok(!rooms.tug(scored,a.id,beat-2000));
assert.ok(rooms.tug(scored,a.id,beat));
assert.ok(!rooms.tug(scored,a.id,beat+200));
assert.ok(rooms.tug(scored,b.id,beat+400));
assert.equal(scored.hp,220-scored.members[0].score);
assert.equal(scored.members[1].score,0);
assert.ok(!rooms.tug(scored,b.id,room.end));
assert.equal(rooms.reward(guest,code,room.end-1).error,"ineligible");
assert.equal(rooms.reward(friend,code,room.end).error,"ineligible");
const reward=rooms.reward(guest,code,room.end);
assert.equal(reward.chests,2);
assert.equal(reward.gold,scored.members[0].score*5);
assert.equal(claimRound(state,reward),true);
state.voyage=readVoyage(state.voyage);
assert.equal(claimRound(state,reward),false);
assert.equal(rooms.read(code,room.expires),null);
console.log("PASS private rounds, 8 seats, reconnect, timer, verified results, idempotence and reward expiry");

const data=new Map();
globalThis.localStorage={getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,v)};
globalThis.document=globalThis.window=new EventTarget();
const save=await import("../js/save.js");
await save.saveReady;
const fish={name:"ปลานิล",weight:9,hp:100,location:"river",rarity:"common"};
await save.configureAutoSell({enabled:true,maxRarity:"cosmic",first:true,record:true,special:true});
const catchFish = (status,weight=9)=>save.changeSave(s=>save.recordCatch(s,{...fish,status,weight}));
assert.ok(!(await catchFish("ธรรมดา")).autoSale);
assert.ok((await catchFish("ธรรมดา")).autoSale);
assert.ok(!(await catchFish("ธรรมดา",11)).autoSale);
for (const [status] of fishStatuses.slice(1)) {
  const result=await catchFish(status);
  assert.equal(result.album,status==="สายรุ้ง");
  assert.equal(result.autoSale,0);
}
assert.equal((await catchFish("สายรุ้ง")).album,false);
assert.equal(save.game.voyage.chests,3);
assert.equal(save.game.inventory.length,8);
assert.ok(save.game.inventory.every(item=>item.locked));
const ids=save.game.inventory.map(f=>f.id);
assert.equal((await save.sellFish(ids)).count,0);
await save.lockFish(ids[0],false);
assert.equal((await save.sellFish(ids)).count,1);
const restored=save.readCloudSnapshot(save.cloudSnapshot()).progress;
assert.ok(restored.inventory.every(f=>f.locked));
assert.equal(restored.voyage.chests,3);
assert.equal(restored.museum[fish.name].finishes.length,6);
console.log("PASS automatic sale exclusions, manual locks, all finishes, single album payment and backup");

// A pre-album player can already have all six colors in storage. Loading
// a second time must not grant another completion award.
const legacy=JSON.parse(localStorage.getItem("gameData"));
delete legacy.finishVersion;
legacy.museum[fish.name]={count:6,heaviest:9};
legacy.inventory=fishStatuses.map(([status],index)=>({...fish,status,id:String(index)}));
localStorage.setItem("gameData",JSON.stringify(legacy));
await save.changeSave(()=>{});
await save.changeSave(()=>{});
assert.equal(save.game.voyage.chests,legacy.voyage.chests+3);
assert.equal(save.game.money,legacy.money+25000);
console.log("PASS legacy six-color collections migrate and earn exactly once");
