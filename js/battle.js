import { rarityKeys, speciesByName } from "./locations.js";
import { gearSet, rodStats } from "./equipment.js";
import { fishHP } from "./fish-rules.js";
import { riftSpecies, riftWater } from "./rift.js";

export const styles = { dash:"พุ่งกระชาก", power:"พละกำลัง", feint:"เจ้าเล่ห์", boss:"บอส" };
export const slack = .12, overload = .9;
const clamp = n => Math.max(0, Math.min(1, n));
// A resistance budget in seconds, not a minimum time to land a fish.
const endurance = [4, 5.5, 8, 11, 16, 24, 34];

export function fishProfile(fish) {
  const species = speciesByName.get(fish.name);
  const tier = rarityKeys.indexOf(species.rarity);
  // Stable catalog IDs keep the same behaviour in the guide, on retries and
  // after a reload. Large species put a little more load on the line.
  const id = species.questIndex ?? riftSpecies.indexOf(species);
  const style = tier === 6 ? "boss" : ["dash","power","feint"][id % 3];
  const strength = .94 + (id % 11) * .008 + Math.log10(1 + species.maxWeight) * .024;
  return { tier, style, strength };
}

export function createBattle(fish, gear, random = Math.random, profile = fishProfile(fish)) {
  const { tier, style, strength } = profile;
  const { power, flex, strength: durability, reel, protection } = rodStats(gear.rod, gear.mod);
  const pair = gearSet(gear.rod, gear.lure);
  const greenBonus = (gear.lure.id === "control" ? gear.lure.bonus : 0) + (pair?.green || 0) + (gear.mod?.green || 0);
  const counterBonus = (gear.lure.id === "dragonfly" ? gear.lure.bonus : 0) + (pair?.counter || 0) + (gear.mod?.counter || 0);
  const rift = fish.location === riftWater.id;
  const difficulty = tier / 6;
  const baseStart = .37 + .13*difficulty - greenBonus;
  // Draws already fit the rod. The last 40% of its capacity leaves less
  // headroom to play the fish gently, especially with a stiff rod.
  const loadRatio = (fish.weight ?? 0) / gear.rod.max;
  const stress = (1 + 2.5 * clamp((loadRatio - .6) / .4)) * (1 - protection);
  // Shorter openings for power fish and bosses need a stronger recovery.
  const recovery = style === "power" ? 1.22 + .3*difficulty : style === "boss" ? 1.5 : 1;
  const b = {
    tier, style, random, difficulty, stress, hp: fishHP(fish),
    baseStart, greenStart: baseStart,
    greenEnd: .83,
    rise: (.43 + .14*difficulty) * strength / (1 + reel/200),
    relief: .56 * (1 + reel/100),
    shock: (1.05 + .45*difficulty) * (1 - flex/100),
    breakTime: (.64 - .32*difficulty) * (1 + durability/100),
    slipTime: 1.35 - .56*difficulty,
    speed: 1.76 * recovery * (1 + power/100) / (endurance[tier] * strength * (rift ? 1.12 : 1)),
    tension: .42, progress: 0, danger: 0, holding: false, outcome: null,
    reaction: 1.15, time: 0, cycle: 0, move: "", elapsed: 0, duration: 0,
    counter: false, counterWindow: .44 - .16*difficulty + counterBonus, perfects: 0,
    feintLoad: 0, direction: random() < .5 ? -1 : 1, offset: 0
  };
  nextMove(b);
  return b;
}

function nextMove(b) {
  if (!b.hp) {
    b.move = "dead";
    b.counter = false;
    b.reaction = 0;
    b.danger = 0;
    return;
  }
  const boss = b.style === "boss";
  const heat = boss ? b.progress : 0;
  const vary = () => .85 + b.random() * .3;
  function move(name, seconds) {
    b.move = name;
    b.duration = seconds;
    b.elapsed = 0;
  }
  switch (b.move) {
    case "swim":
      if (b.pattern === "feint") return move("feint", .7 * vary());
      break;
    case "strain":
      if (!boss && b.cycle % 2) return move("rest", 1.85 * vary());
      break;
    case "feint": break;
    case "warning":
      b.direction *= -1;
      return move("rush", .52 + b.difficulty * .1);
    case "rush": return move("rest", (1.35 - .46*heat) * vary());
    default:
      b.counter = false;
      b.feintLoad = 0;
      b.pattern = boss ? ["power","feint","dash"][b.cycle % 3] : b.style;
      b.cycle++;
      b.direction *= -1;
      if (b.pattern === "power") return move("strain", (1.9 + .3*heat) * vary());
      return move("swim", (b.pattern === "feint" ? .85 : 1.65 - .55*heat) * vary());
  }
  b.counter = false;
  move("warning", .68 - .17*b.difficulty - .09*heat - (b.pattern === "feint" ? .1 : 0));
}

// Only a release on the tell followed by an uninterrupted wait through the
// surge can earn a counter. Polling the held state alone can't earn one.
export function setPull(b, held, cancelled = false) {
  if (b.proof && !b.outcome && (cancelled || held !== b.holding) && b.proof.inputs.length < 2048)
    b.proof.inputs.push([b.proof.ticks, cancelled ? 2 : Number(held)]);
  if (cancelled) b.counter = false;
  if (held === b.holding || b.outcome) return;
  b.holding = held;
  b.reaction = 0;
  if (!held) {
    b.counter = !cancelled && b.move === "warning";
    return;
  }
  if (b.counter && b.move === "rest") {
    b.progress = clamp(b.progress + Math.min(.13, .62*b.speed));
    b.perfects++;
    if (b.progress === 1) b.outcome = "caught";
  }
  b.counter = false;
}

function step(b, dt) {
  if (b.reaction > 0) {
    b.reaction -= dt;
    return;
  }
  b.time += dt;
  // Freeze the fight at the point of death. Only holding advances the catch.
  if (b.move === "dead") {
    if (b.holding) {
      b.progress = clamp(b.progress + dt / .8);
      if (b.progress === 1) b.outcome = "caught";
    }
    return;
  }
  b.elapsed += dt;
  if (b.elapsed >= b.duration) nextMove(b);

  if (b.move === "rest" && b.elapsed > b.counterWindow) b.counter = false;
  // A false rest stores the angler's pull for a snap back on the next rush.
  if (b.move === "feint" && b.holding) b.feintLoad += dt;
  const rush = b.move === "rush";
  const strain = b.move === "strain";
  // Squeeze both edges as the fish fights, then reopen during its rest.
  // These same bounds drive the meter, reeling speed and damage.
  const pressure = rush || strain || b.move === "warning" ? 1 : b.move === "swim" ? .55 : 0;
  const squeeze = pressure * (.04 + .025*b.difficulty);
  b.greenStart += (b.baseStart + squeeze - b.greenStart) * dt * 4;
  b.greenEnd += (.83 - squeeze - b.greenEnd) * dt * 4;
  const heat = b.style === "boss" ? b.progress : 0;
  const load = (strain ? 1.62 : b.move === "rest" ? .74 : b.move === "feint" ? .48 : 1) * (1 + .26*heat);
  // Letting the drag run absorbs most of a sudden pull. Holding against it
  // adds the full impulse, even for a fish feigning exhaustion.
  const drag = strain ? .64 : b.move === "warning" ? .47 : 1;
  const rate = b.holding ? b.rise*load : -b.relief*drag;
  const recoil = b.feintLoad * b.shock * .28;
  const impulse = rush ? recoil + (b.holding ? 1.45*b.shock*(1 + .38*heat) : .52) : 0;
  b.tension = clamp(b.tension + (rate + impulse)*dt);
  const tight = b.tension >= overload, loose = b.tension <= slack;
  if (b.holding) {
    const injury = tight ? 32 : rush ? 19 : b.tension > b.greenEnd ? 12 : 2.5;
    b.hp = Math.max(0, b.hp - injury * b.stress * dt);
    if (!b.hp) return nextMove(b);
  }
  b.danger = tight || loose ? b.danger + dt/(tight ? b.breakTime : b.slipTime) : 0;
  if (b.danger >= 1) {
    b.outcome = tight ? "broken" : "slipped";
    return;
  }

  const green = b.tension >= b.greenStart && b.tension <= b.greenEnd;
  const leverage = green ? 1 + .46*(b.tension - b.greenStart)/(b.greenEnd - b.greenStart) : .44;
  const gain = strain ? .42 : b.move === "rest" ? 1.35 : b.move === "feint" ? .35 : 1;
  const retreat = rush ? .22 : strain ? .11 : .065;
  const speed = b.holding ? (rush || tight || loose ? 0 : gain*leverage) : -retreat;
  b.progress = clamp(b.progress + b.speed*speed*dt);
  if (b.progress === 1) b.outcome = "caught";

  const target = b.move === "feint" ? b.offset : b.direction * (rush ? 1 : b.move === "rest" ? .16 : .48);
  b.offset += (target - b.offset) * dt * (rush ? 5 : 1.6);
}

export function advanceBattle(b, seconds) {
  // Ranked fights run fixed steps so a short list of inputs can be
  // reproduced exactly by the Worker, independent of screen refresh rate.
  if (b.proof) {
    b.fraction += seconds * 120;
    while (b.fraction >= 1 && !b.outcome) {
      b.fraction--;
      b.proof.ticks++;
      step(b, 1/120);
    }
    return;
  }
  // Substep slow frames so a surge cannot skip the red zone.
  while (seconds > 0 && !b.outcome) {
    const dt = Math.min(seconds, 1/120);
    step(b, dt);
    seconds -= dt;
  }
}

export function rankedBattle(ticket, gear) {
  let seed = ticket.seed;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);
  const b = createBattle(ticket.fish, gear, random);
  b.fraction = 0;
  b.proof = { ticket:ticket.id, ticks:0, inputs:[] };
  return b;
}

// Replay only bounded, ordered button transitions. No score, HP, timing
// bonus or catch outcome is accepted directly from the client.
export function replayBattle(ticket, gear, proof, elapsedMs) {
  const {ticks,inputs} = proof || {};
  if (proof?.ticket !== ticket.id || !Number.isInteger(ticks) || ticks < 1 ||
      ticks > 120 * 300 || ticks * 1000 > (elapsedMs + 80) * 120 ||
      !Array.isArray(inputs) || inputs.length > 2048) return null;
  const b = rankedBattle(ticket,gear);
  let tick = 0;
  function advanceTo(end) {
    while (tick < end && !b.outcome) { step(b,1/120); tick++; }
  }
  for (const input of inputs) {
    if (!Array.isArray(input) || input.length !== 2) return null;
    const [at,action] = input;
    if (!Number.isInteger(at) || at < tick || at > ticks || ![0,1,2].includes(action)) return null;
    advanceTo(at);
    if (b.outcome) return null;
    setPull(b,action === 1,action === 2);
  }
  advanceTo(ticks);
  return tick === ticks && b.outcome ? { outcome:b.outcome,hp:fishHP(b) } : null;
}
