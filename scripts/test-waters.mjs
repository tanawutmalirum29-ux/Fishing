import assert from "node:assert/strict";
import { byteLength, packCloud, unpackCloud, CLOUD_LIMIT } from "../js/cloud-codec.js";
import { compareRods, collectionAt, isNewCatch, oddsText, readJournal, speciesChances, waters } from "../js/journal.js";
import { firstCatchGold } from "../js/economy.js";
import { fishArt } from "../js/art.js";
import { fishAt, fishingPool, simulationBuff, speciesByName } from "../js/locations.js";
import { readTackle, rods, lures } from "../js/equipment.js";
import { WEATHER_MS, weatherAt, companionRoll, companionIds } from "../js/waters.js";

const shark = speciesByName.get("ปลาฉลามน้ำจืด");
const trials = compareRods(shark,readTackle(),null,[]);
assert.equal(trials[0].count,32);
assert.equal(trials[0].chance,0);
assert.equal(trials[1].rod.id,"jade");
assert.equal(trials[1].count,37);
assert.equal(oddsText(trials[1].chance),"0.3542%");
assert.equal(oddsText(trials[2].chance),"0.5362%");
assert.equal(oddsText(1e-9),"<0.0001%");
for (const w of waters) {
  const museum = Object.fromEntries(fishAt(w.id).map(f=>[f.name,{count:1}]));
  assert.ok(collectionAt(museum,w.id).complete);
  assert.equal(readJournal({title:w.id},museum).title,w.id);
  delete museum[fishAt(w.id)[0].name];
  assert.equal(readJournal({title:w.id},museum).title,"");
  for (const rod of rods) for (const level of [0,1,2,3]) {
    const pool = fishingPool(w.id,rod,lures.at(-1),simulationBuff(w.id,level),["luck"]);
    const chances = speciesChances(pool);
    assert.equal(chances.size,new Set(pool.pairs.map(pair=>pair.fish.name)).size);
    assert.ok(Math.abs([...chances.values()].reduce((a,b)=>a+b,0)-(pool.total ? 1 : 0)) < 1e-10);
  }
}

const day = Date.parse("2026-12-18T06:00:00+07:00");
const available = new Set();
for (let i=0;i<48;i++) {
  const at = day + i*WEATHER_MS;
  const sky = weatherAt(at);
  assert.equal(sky.night,i>=24);
  if (sky.id === "moon") assert.ok(sky.night);
  assert.deepEqual(weatherAt(at+WEATHER_MS-1),sky);
  assert.equal(sky.end,at+WEATHER_MS);
  assert.equal(companionRoll(at,()=>1/8),null);
  const companion = companionRoll(at,()=>0);
  if (sky.fish) available.add(companion);
  else assert.equal(companion,null);
}
assert.deepEqual(available,new Set(companionIds));
assert.deepEqual(readJournal({best:-1,tint:true,aura:true,title:"boss",buddy:"rain"},{}),
  readJournal(null,{}));

// Preserve real receipts, Thai names and IDs, including large collections.
const raw = JSON.stringify({progress:{inventory:Array.from({length:5000},(_,i)=>({
  id:crypto.randomUUID(),name:shark.name,weight:i*.13,hp:97,status:"ธรรมดา",
  fishingSnapshot:{rod:"jade",startedAt:day+i,location:"river",finalGear:{rod:"jade",lure:"wood"}}
}))}});
const compressed = await packCloud(raw);
assert.ok(byteLength(raw)>CLOUD_LIMIT && byteLength(compressed)<CLOUD_LIMIT);
assert.equal(await unpackCloud(compressed),raw);
assert.equal(await unpackCloud(await packCloud('{"old":true}')),'{"old":true}');
await assert.rejects(unpackCloud(compressed.slice(0,-8)));
await assert.rejects(unpackCloud("a".repeat(CLOUD_LIMIT+1)));
console.log("PASS guide, titles, day/night, weather and lossless cloud round trip",byteLength(raw),"->",byteLength(compressed),"bytes");

// The weather roll, an auto-sale and the discovery must each settle once.
const values = new Map();
globalThis.localStorage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
globalThis.window = {addEventListener(){}};
globalThis.document = {dispatchEvent(){}};
const save = await import("../js/save.js");
await save.saveReady;
// Every catalogue silhouette uses exactly the same asset after discovery.
// Play through the whole album twice, changing status, HP and weight.
const album = structuredClone(save.game);
album.money = 0;
assert.deepEqual(firstCatchGold,{common:25,rare:50,epic:150,legendary:500,mythical:1500,secret:5000,cosmic:15000});
for (const species of speciesByName.values()) {
  const shadow = fishArt(species,true,album.museum);
  assert.match(shadow,/fish-art silhouette/);
  const fish = {...species,weight:species.minWeight,status:"ธรรมดา",hp:0,boosts:["money"]};
  const before = album.money;
  const result = save.recordCatch(album,fish);
  assert.equal(result.first,true);
  assert.equal(result.discoveryGold,firstCatchGold[fish.rarity]);
  assert.equal(album.money,before+result.discoveryGold);
  assert.ok(isNewCatch(album,fish));
  const portrait = fishArt(species,true,album.museum);
  assert.doesNotMatch(portrait,/silhouette/);
  assert.equal(portrait.match(/src="[^"]+"/)[0],shadow.match(/src="[^"]+"/)[0]);
  const repeat = save.recordCatch(album,{...fish,status:"ทอง",hp:100,weight:species.maxWeight*1.4});
  assert.equal(album.museum[fish.name].bestStatus,"ทอง");
  assert.ok(!repeat.first && repeat.record && !isNewCatch(album,fish));
  assert.equal(repeat.discoveryGold,0);
  assert.equal(album.money,before+result.discoveryGold);
}
assert.equal(album.money,754950);
console.log("PASS",speciesByName.size,"first catches, silhouette sources and repeat catches",album.money,"G");
const rainbow = {...speciesByName.get("ปลานิล"),weight:10,status:"สายรุ้ง",hp:100};
assert.doesNotMatch(fishArt(rainbow,true,{}),/fish-effect/);
album.autoSell = {enabled:true,maxRarity:"cosmic"};
const kept = album.inventory.length;
assert.ok(save.recordCatch(album,rainbow).autoSale>0);
save.recordCatch(album,{...rainbow,status:"ธรรมดา"});
assert.equal(album.museum[rainbow.name].bestStatus,"สายรุ้ง");
assert.equal(album.inventory.length,kept);
await save.configureAutoSell({enabled:true,maxRarity:"cosmic"});
const ticket = {companion:"mist",gear:{rod:"bamboo",lure:"wood",mod:"standard"},
  fish:{name:"ปลานิล",rarity:"common",status:"ธรรมดา",weight:25,location:"river",barSpeed:201}};
await save.changeSave(s=>{
  for (const fish of fishAt("river")) if (fish.name !== ticket.fish.name) s.museum[fish.name] = {count:1,heaviest:10};
});
const startingGold = save.game.money;
const cast = await save.beginCast("river",null,ticket);
await save.escapeCast(cast.id,88);
assert.equal(save.game.money,startingGold);
assert.equal(save.game.museum[ticket.fish.name],undefined);
const retry = await save.beginCast("river",{...cast.fish,hp:88});
const caught = await save.finishCast(retry.id);
assert.ok(caught.first && caught.titleUnlocked && !caught.record && caught.autoSale);
assert.equal(caught.discoveryGold,25);
assert.equal(await save.finishCast(retry.id),null);
assert.equal(save.game.money,startingGold+caught.autoSale+25);
const snapshot = save.readCloudSnapshot(save.cloudSnapshot()).progress;
assert.ok(isNewCatch(snapshot,ticket.fish));
assert.equal(save.recordCatch(snapshot,ticket.fish).discoveryGold,0);
assert.equal(save.game.journal.companions.mist,1);
assert.equal(save.game.inventory.length,0);
for (const weight of [30,30,25]) {
  const next = await save.beginCast("river",null,{...ticket,companion:null,fish:{...ticket.fish,weight}});
  const result = await save.finishCast(next.id);
  assert.ok(!result.first && !result.titleUnlocked);
  assert.equal(result.discoveryGold,0);
  assert.equal(result.record,save.game.museum[ticket.fish.name].count === 2);
}
assert.equal(save.game.journal.companions.mist,1);
console.log("PASS auto-sold discovery, title, weight record and companion through paid retry");

// Two different paid casts in different tabs can land the same species.
const secondTab = await import("../js/save.js?otherangler");
await secondTab.saveReady;
await save.changeSave(s=>{ s.tackle.bait=5; s.autoSell.enabled=false; });
const sea = {...ticket,companion:null,fish:{...ticket.fish,name:"ปลาการ์ตูน",rarity:"rare",location:"sea",weight:3}};
const balance = save.game.money;
const a = await save.beginCast("sea",null,sea);
const b = await secondTab.beginCast("sea",null,sea);
const landings = await Promise.all([save.finishCast(a.id),secondTab.finishCast(b.id)]);
save.refreshGame();
assert.deepEqual(landings.map(r=>r.discoveryGold).sort((a,b)=>a-b),[0,50]);
assert.equal(save.game.museum[sea.fish.name].count,2);
assert.equal(save.game.money,balance+50);
assert.ok(!isNewCatch(save.game,sea.fish));
console.log("PASS two paid catches, one discovery payment");
