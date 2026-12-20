import { BOSS_HP, BOSS_MS } from "../js/waters.js";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { FishingBoard } from "../worker/board.js";
import { rankedBattle, setPull, advanceBattle } from "../js/battle.js";
import { equipped, readTackle } from "../js/equipment.js";
import { seasonStart, seasonEnd, readRankWallet, paySeason } from "../js/rank-season.js";

// Run the same SQL and battle code as the Durable Object on an isolated board.
const db = new DatabaseSync(":memory:");
const sql = { exec(query,...args) {
  const rows = db.prepare(query).all(...args);
  return {toArray:() => rows};
} };
const board = new FishingBoard(sql);
const t = seasonStart(0) + 1000;
const gear = {water:"river",rod:"bamboo",lure:"wood",mod:"shell"};
const one = {name:"  ปลาทอง ",avatar:"cat"}, two = {name:"ปลาฟ้า",avatar:"penguin"};
const view = (id,data,now = t+90000) => board.submit("board",id,data,now);
assert.deepEqual(view("a",one,t).board,[]);
assert.equal(board.submit("cast","a",{...gear,water:"rift"},t).error,"water");
assert.equal(board.submit("cast","a",{...gear,mod:"missing"},t).error,"gear");

function cast(id,now,retry) {
  // Same common fish for both players to exercise tie breaking.
  const roll = Math.random;
  try {
    Math.random = () => .00001;
    const result = board.submit("cast",id,{...gear,retry},now);
    assert.ok(result.ticket,result.error);
    return result.ticket;
  } finally { Math.random = roll; }
}
function play(ticket,pull) {
  const b = rankedBattle(ticket,equipped(ticket.gear));
  while (!b.outcome && b.time < 50) {
    const safe = b.move !== "warning" && b.move !== "rush";
    setPull(b,pull && (b.move === "dead" || safe && (b.tension < (b.holding ? .77 : .48) || b.counter)));
    advanceBattle(b,.1);
  }
  assert.equal(b.outcome === "caught",pull);
  return b.proof;
}

const first = cast("a",t), second = cast("b",t);
assert.equal(board.submit("cast","a",gear,t+10).error,"busy");
assert.deepEqual(view("a",one,t+200).board,[]);
const proof = play(first,true);
const landing = {...one,proof,rp:999999,fish:{rarity:"cosmic"}};
assert.equal(board.submit("land","b",landing,t+5000).error,"ticket");
assert.equal(board.submit("land","a",landing,t+500).error,"battle");
assert.equal(board.submit("land","a",{proof:{...proof,inputs:[]}},t+55000).error,"battle");
const accepted = board.submit("land","a",landing,t+60000);
assert.equal(accepted.credit.damage,10);
assert.equal(accepted.boss.hp,BOSS_HP-10);
assert.equal(accepted.season.rp,5);
assert.equal(accepted.season.landed,1);
const repeated = board.submit("land","a",landing,t+61000);
assert.deepEqual(repeated.credit,accepted.credit);
assert.deepEqual(repeated.boss,accepted.boss);
assert.deepEqual(repeated.season,accepted.season);
const other = board.submit("land","b",{...two,proof:play(second,true)},t+62000);
assert.equal(other.boss.players,2);
assert.equal(other.boss.mine,10);
assert.equal(other.boss.hp,BOSS_HP-20);
assert.equal(other.place,2);
assert.deepEqual(other.board.map(p => p.name),["ปลาทอง","ปลาฟ้า"]);
assert.deepEqual(Object.keys(other.board[0]).sort(),["avatar","name","place","rp","self","stats"]);
const {name,weight,status} = first.fish;
const firstStats = {landed:1,completed:0,rod:"bamboo",skin:null,heaviest:{name,weight,status}};
assert.deepEqual(other.board[0].stats,firstStats);
assert.deepEqual(view("c",{stats:{landed:500}}).board[1].stats,other.board[0].stats);
// Only the owner can change their display. No save fields or receipts leak
// through the public stats, and changing cosmetic gear never advances RP.
const heaviest = {name:"ปลาปักเป้าธารา",status:"ทอง",weight:112.31};
const skin = {tier:"epic",season:1};
view("a",{...one,frame:"cosmic",showcase:{rod:"titanium",skin:{...skin,key:"private"},landed:1000,
  heaviest:{...heaviest,id:"private",snapshot:{secret:true}},rp:100000,completed:6}});
const shown = view("b",two).board[0];
assert.equal(shown.rp,5);
assert.equal(shown.frame,"cosmic");
assert.deepEqual(shown.stats,{...firstStats,rod:"titanium",skin,heaviest});
view("a",{...one,frame:"../invalid",showcase:{rod:"bamboo",skin,heaviest:{...heaviest,weight:90000}}});
assert.ok(!("frame" in view("b",two).board[0]));
view("a",{...one,showcase:{rod:"unknown",skin,heaviest:{...heaviest,weight:110}}});
assert.deepEqual(view("b",two).board[0].stats,{...firstStats,heaviest});
assert.equal(view("a",{name:"สมุทร",avatar:"invalid"}).place,1);
assert.equal(view("b",two).board[0].name,"สมุทร");
assert.equal(view("b",two).board[0].avatar,"angler");
const escaped = cast("c",t);
const failed = play(escaped,false);
assert.equal(board.submit("land","c",{proof:failed},t+60000).error,"battle");
const retry = cast("c",t+61000,failed);
assert.equal(retry.fish.name,escaped.fish.name);
assert.equal(retry.fish.weight,escaped.fish.weight);
assert.equal(board.submit("land","c",{proof:failed},t+63000).error,"ticket");
assert.equal(board.submit("land","c",{proof:play(retry,true)},t+3700000).error,"battle");
assert.equal(view("c",{}).place,0);

// Share only on request, and expose a view only after mutual acceptance.
const friends = (id,op,fields={},now=t+93000) => board.submit("friends",id,{op,...fields},now);
assert.deepEqual(friends("a","list"),{code:null});
const own = friends("a","publish",{...one,view:{tank:[name],playerId:"private"},rp:9999});
const peer = friends("b","publish",two);
assert.match(own.code,/^[A-F0-9]{12}$/);
assert.equal(own.players[0].rp,5);
assert.equal(friends("a","invite",{target:own.code}).error,"invalid");
assert.equal(friends("a","invite",{target:peer.code}).pending[0].incoming,false);
const inbox = friends("b","list");
assert.equal(inbox.pending[0].incoming,true);
assert.equal(inbox.players.length,1);
assert.ok(!("view" in inbox.pending[0]));
assert.equal(friends("a","accept",{target:peer.code}).error,"invalid");
const linked = friends("b","accept",{target:own.code});
assert.equal(linked.players.length,2);
assert.deepEqual(linked.players[0].view.tank,[name]);
assert.equal(linked.players[0].landed,1);
assert.ok(!JSON.stringify(linked).includes("private"));
assert.ok(linked.players.every(p=>!("guest" in p)));
assert.equal(friends("a","list",{},seasonEnd(0)+1).players[0].rp,0);
assert.equal(friends("b","remove",{target:own.code}).players.length,1);
assert.equal(friends("a","list").players.length,1);
friends("b","invite",{target:own.code});
friends("a","accept",{target:peer.code});
assert.deepEqual(friends("a","disable"),{code:null});
assert.equal(friends("b","list").players.length,1);
assert.equal(friends("b","invite",{target:own.code}).error,"invalid");
console.log("PASS consent, friend visits, verified season score, removal and opt-out");

// Only the first hundred and the requesting player are returned.
for (let i=0;i<99;i++) sql.exec("INSERT INTO scores VALUES(?,?,?,?,?,?,?)",
  "fixture"+i,0,100+i,t,"player"+i,"angler",JSON.stringify({
    id:0,landed:100+i,rare:30,epic:12,species:["one","two","three","four","five"],reachedAt:t
  }));
const last = view("b",two);
assert.equal(last.place,101);
assert.equal(last.board.length,101);
assert.equal(last.board[100].self,true);
assert.deepEqual(last.board[100].stats,firstStats);
assert.deepEqual(last.board[0].stats,{landed:198,completed:4});
assert.equal(last.cutoff,5);
assert.equal(view("a",one).board.length,100);
assert.equal(view("c",{}).board.length,100);
const nextSeason = view("b",two,seasonEnd(0)+1);
assert.deepEqual(nextSeason.board,[]);
assert.deepEqual(nextSeason.closed,[{id:0,rp:5,landed:1,place:101}]);
const state = {rankWallet:readRankWallet(),money:0,tackle:readTackle()};
for (let i=0;i<2;i++) for (const entry of nextSeason.closed) paySeason(state,entry,entry.place);
assert.equal(state.money,5000);
assert.equal(state.rankWallet.history.length,1);
// A whole raid at the next hour. Each strike passes a real battle replay.
const raid = t + BOSS_MS;
const late = cast("late",raid-2000);
assert.equal(board.submit("land","late",{proof:play(late,true)},raid+60000).credit.damage,0);
assert.equal(view("a",{damage:9999,best:600},raid).boss.hp,BOSS_HP);
for (let i=0;i<BOSS_HP/10;i++) {
  const guest = i<5 ? "a" : "b";
  const start = raid+10000*i;
  const ticket = cast(guest,start);
  const result = board.submit("land",guest,{proof:play(ticket,true)},start+9000);
  assert.equal(result.boss.hp,BOSS_HP-(i+1)*10);
  if (result.boss.hp) assert.equal(result.boss.best,0);
  else assert.equal(result.boss.best,BOSS_HP-50);
}
const after = cast("extra",raid+800000);
assert.equal(board.submit("land","extra",{proof:play(after,true)},raid+820000).credit.damage,0);
const returning = view("a",one,raid+BOSS_MS).boss;
assert.equal(returning.hp,BOSS_HP);
assert.equal(returning.mine,0);
assert.equal(returning.best,50);
assert.equal(view("extra",{},raid+BOSS_MS).boss.best,0);
console.log("PASS shared boss HP, rejected duplicate and late damage, rollover and returning contributor");
db.close();
console.log("PASS shared guest standings, battle receipts, retries, cutoff and season rollover");
