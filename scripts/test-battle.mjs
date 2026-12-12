import assert from "node:assert/strict";
import { advanceBattle, createBattle, fishProfile, setPull, styles } from "../js/battle.js";
import { rods, lures, mods } from "../js/equipment.js";
import { fishAt, speciesByName } from "../js/locations.js";

const basic = { rod:rods[0], lure:lures[0] };
const premium = { rod:rods.find(r => r.id === "cosmic"), lure:lures.find(l => l.id === "control") };
const fish = fishAt("river");
const dash = fish[0];
const fixed = () => .5;
const fresh = () => createBattle(dash, basic, fixed);
const waitFor = (b, move) => {
  for (let i = 0; i < 400 && !b.outcome && b.move !== move; i++) advanceBattle(b, .01);
  assert.equal(b.move, move);
  assert.equal(b.outcome, null);
};

// Upgrades share one slot. Compare each pair with the same rod, lure and fish.
{
  const fight = id => createBattle(dash, {...basic,mod:mods.find(m => m.id === id)}, fixed);
  const approximately = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, a + " != " + b);
  assert.equal(new Set(mods.map(m => m.id)).size,12);
  approximately(fight("shell").breakTime,fresh().breakTime*1.12);
  approximately(fight("feather").shock,fresh().shock*.95);
  approximately(fight("feather").stress,fresh().stress*.95);
  approximately(fight("bearing").relief,fresh().relief*1.06);
  assert.ok(fight("bearing").rise < fresh().rise);
  for (const upgrade of mods.filter(m => m.upgradeOf)) {
    const base = mods.find(item => item.id === upgrade.upgradeOf);
    assert.ok(base.price < upgrade.price);
    const effects = item => ["green","counter","power","protection"].filter(key => item[key]);
    assert.deepEqual(effects(upgrade),effects(base));
    assert.equal(effects(upgrade).length,1);
  }
  approximately(fight("pearl").stress,.66 * fresh().stress);
  approximately(fight("cushion").stress,.70 * fresh().stress);
  approximately(fight("guide").greenStart-fight("prism").greenStart,.01);
  approximately(fight("solar").speed/fight("winch").speed,1.12/1.10);
  approximately(fight("tide").counterWindow-fresh().counterWindow,.08);
  approximately(fight("chrono").counterWindow-fresh().counterWindow,.10);
  const fly = lures.find(l => l.id === "dragonfly");
  const extra = createBattle(dash,{...basic,lure:fly,mod:mods.find(m => m.id === "chrono")},fixed);
  approximately(extra.counterWindow-fresh().counterWindow,.26);
}

// Reach a real tell while pulling. Only one correctly timed pair of edges
// earns progress. Pressing early, waiting too long and key repeat do not.
function onTell() {
  const b = fresh();
  setPull(b, true);
  advanceBattle(b, .7);
  setPull(b, false);
  advanceBattle(b, .55);
  setPull(b, true);
  waitFor(b, "warning");
  setPull(b, false);
  return b;
}
{
  const b = onTell();
  waitFor(b, "rest");
  const before = b.progress;
  setPull(b, true);
  assert.ok(b.progress > before);
  const after = b.progress;
  setPull(b, true);
  setPull(b, false);
  setPull(b, true);
  assert.equal(b.perfects, 1);
  assert.equal(b.progress, after);

  const late = onTell();
  waitFor(late, "rest");
  advanceBattle(late, late.counterWindow + .02);
  setPull(late, true);
  assert.equal(late.perfects, 0);
  const early = onTell();
  waitFor(early, "rush");
  setPull(early, true);
  advanceBattle(early, .05);
  setPull(early, false);
  waitFor(early, "rest");
  setPull(early, true);
  assert.equal(early.perfects, 0);
}
{
  const weak = fresh(), strong = createBattle(dash, premium, fixed);
  assert.ok(strong.speed > weak.speed && strong.shock < weak.shock);
  assert.ok(strong.breakTime > weak.breakTime && strong.rise < weak.rise && strong.relief > weak.relief);
  assert.ok(strong.greenStart < weak.greenStart && strong.greenEnd === weak.greenEnd);
  const next = [weak, fresh(), fresh()];
  for (const [i, b] of next.entries()) {
    b.tension = [.23, .48, .72][i];
    setPull(b, true);
    advanceBattle(b, .1);
  }
  assert.ok(next[2].progress > next[1].progress && next[1].progress > next[0].progress);
  const p = weak.progress;
  setPull(weak, false);
  advanceBattle(weak, .1);
  assert.ok(weak.progress < p);
  const b = fresh();
  setPull(b, true);
  advanceBattle(b, 1.4);
  assert.ok(b.danger > 0 && !b.outcome);
  setPull(b, false);
  advanceBattle(b, .23);
  assert.equal(b.danger, 0);
}
{
  const power = createBattle(fish[1], basic, fixed);
  assert.equal(power.move, "strain");
  const trick = createBattle(fish[2], basic, fixed);
  setPull(trick, true);
  waitFor(trick, "feint");
  advanceBattle(trick, .5);
  assert.ok(trick.feintLoad > 0);
  waitFor(trick, "warning");

  const boss = fish.find(f => f.rarity === "cosmic");
  const low = createBattle(boss, basic, fixed);
  const high = createBattle(boss, basic, fixed);
  high.progress = .85;
  for (const b of [low,high]) {
    setPull(b, true);
    advanceBattle(b, .2);
  }
  assert.ok(high.tension > low.tension);
}

{
  const b = onTell();
  const initial = fresh();
  assert.ok(b.greenStart > initial.greenStart && b.greenEnd < initial.greenEnd);
  waitFor(b, "rest");
  const narrow = b.greenEnd - b.greenStart;
  const hp = b.hp;
  advanceBattle(b, .4);
  assert.ok(b.greenEnd - b.greenStart > narrow);
  assert.equal(b.hp, hp); // No injury while easing off the line.
  const guide = createBattle(dash, {...basic, mod:mods.find(m => m.id === "guide")}, fixed);
  assert.ok(Math.abs(guide.greenStart - initial.greenStart + .05) < 1e-8);
  const winch = createBattle(dash, {...basic, mod:mods.find(m => m.id === "winch")}, fixed);
  assert.ok(winch.speed > initial.speed);
  const safe = fresh(), tight = fresh();
  tight.tension = .91;
  for (const fight of [safe, tight]) {
    setPull(fight, true);
    advanceBattle(fight, .2);
  }
  assert.ok(100 > safe.hp && safe.hp > tight.hp);
}
{
  // The fatal substep wins even if the line would break on the same tick.
  const b = fresh();
  Object.assign(b, {hp:.01, move:"rush", tension:.99, danger:.999, progress:.25});
  setPull(b, true);
  advanceBattle(b, 1/120);
  assert.equal(b.move, "dead");
  assert.equal(b.outcome, null);
  assert.equal(b.danger, 0);
  const meter = () => [b.tension, b.greenStart, b.greenEnd, b.offset, b.direction, b.elapsed];
  const frozen = meter();
  advanceBattle(b,.1);
  assert.ok(b.progress > .25 && b.progress < 1);
  setPull(b, false);
  const paused = b.progress;
  advanceBattle(b,30);
  assert.equal(b.outcome, null);
  assert.equal(b.progress, paused);
  assert.deepEqual(meter(), frozen);
  setPull(b,true);
  advanceBattle(b,.8);
  assert.equal(b.outcome,"caught");
  assert.deepEqual(meter(), frozen);
  const retry = createBattle({...dash,hp:0},basic,fixed);
  advanceBattle(retry,5);
  assert.equal(retry.progress,0);
  assert.equal(retry.outcome,null);
  setPull(retry,true);
  advanceBattle(retry,1);
  assert.equal(retry.outcome,"caught");
}
{
  // Play exactly the same boss close to the Dragon rod's limit, with
  // cushioning, and with a stronger rod. Dead fish can still be landed.
  const boss = fish.find(f => f.rarity === "cosmic");
  const weight = rods.find(r => r.id === "dragon").max * .99;
  function land(id, mod) {
    const gear = {...basic, rod:rods.find(r => r.id === id), mod};
    const b = createBattle({...boss, weight}, gear, fixed);
    while (!b.outcome && b.time < 90) {
      setPull(b, b.move === "dead" || !["warning","rush"].includes(b.move) && (b.tension < (b.holding ? .78 : .46) || b.counter));
      advanceBattle(b,.1);
    }
    assert.equal(b.outcome, "caught");
    return b.hp;
  }
  assert.equal(land("dragon"), 0);
  assert.ok(land("dragon", mods.find(m => m.id === "cushion")) > 0);
  assert.ok(land("abyss") > 0);
}

let seed = 12345;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed/2**32;
}
const targets = [[3,5],[4,7],[6,10],[8,14],[12,20],[18,30],[25,45]];
const times = targets.map(() => []);
const moves = new Map(Object.keys(styles).map(k => [k, new Set()]));
// Keep every existing fish on the same seeded movement sequence when new
// quests are inserted into individual waters. Test additions in quest order.
const byRelease = fish => fish.questIndex >= 881 ? fish.questIndex : 0;
for (const f of [...speciesByName.values()].sort((a,b) => byRelease(a) - byRelease(b))) {
  const profile = fishProfile(f);
  assert.ok(styles[profile.style], f.name);
  // Even the top rod needs input and tension management.
  for (const held of [true,false]) {
    const b = createBattle(f, premium, random);
    setPull(b, held);
    advanceBattle(b, 6);
    assert.equal(b.outcome, held ? "broken" : "slipped", f.name);
  }
  // Standardised gear isolates combat from the separate weight eligibility
  // check at cast time. Sample player reacts to the HUD every 100 ms.
  const b = createBattle(f, basic, random);
  while (!b.outcome && b.time < 90) {
    moves.get(b.style).add(b.move);
    const safe = b.move !== "warning" && b.move !== "rush";
    setPull(b, b.move === "dead" || safe && (b.tension < (b.holding ? .78 : .46) || b.counter));
    advanceBattle(b, .1);
  }
  assert.equal(b.outcome, "caught", f.name);
  assert.equal(b.progress, 1);
  times[b.tier].push(b.time);
}
assert.ok(moves.get("dash").has("rush"));
assert.ok(moves.get("power").has("strain"));
assert.ok(moves.get("feint").has("feint"));
for (const move of ["strain","feint","rush","rest"]) assert.ok(moves.get("boss").has(move));
times.forEach((values, i) => {
  const average = values.reduce((sum,n) => sum+n,0)/values.length;
  const [min,max] = targets[i];
  console.log(`Tier ${i+1} · ${values.length} species · ${average.toFixed(1)}s mean (target ${min}–${max}s)`);
  assert.ok(average >= min && average <= max);
});
