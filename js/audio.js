const read = key => localStorage.getItem("club.audio." + key);
let enabled = read("enabled") !== "off";
let ambience = read("ambience") !== "off";
let music = read("music") !== "off";
const savedVolume = Number(read("volume") ?? .65);
let volume = Number.isFinite(savedVolume) ? Math.max(0,Math.min(1,savedVolume)) : .65;
let ctx, master, water, waterNoise;
const inGame = () => document.body.dataset.page === "game";
const canPlay = () => enabled && ctx?.state === "running" && !document.hidden && !paused;

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < channel.length; i++) {
    previous = 0.66 * previous + 0.34 * (Math.random() * 2 - 1);
    channel[i] = previous;
  }
  return buffer;
}
const habitats = {
  river:      [840,.14,.11,"bird"],       sea:        [1450,.12,.17,"surf"],
  lava:       [280,.27,.18,"bubble"],     candyland:  [1160,.16,.08,"chime"],
  deepsea:    [350,.07,.13,"bubble"],     ancientsea: [640,.09,.15,"surf"],
  bonerealm:  [470,.08,.10,"hollow"],     skyrealm:   [1700,.10,.08,"bird"],
  toxicmarsh: [590,.19,.12,"bubble"],     frostlake:  [1900,.08,.07,"chime"],
  mooncrater: [420,.06,.08,"hollow"],     clocktower: [720,.20,.07,"tick"],
  dreamgrove: [1040,.11,.09,"chime"],    rift:       [260,.06,.12,"hollow"]
};
let habitat = "river";
export function setHabitat(id) {
  if (habitat === id || !Object.hasOwn(habitats,id)) return;
  habitat = id;
  stopWater();
  updateWater();
}
function accent(kind, bus) {
  const pitch = .94 + Math.random() * .13;
  const note = (a,b,delay,length,amp,wave = "sine") => tone(a*pitch,b*pitch,delay,length,amp,wave,bus);
  switch (kind) {
    case "bird": note(1580,2230,0,.10,.067); note(1920,1340,.13,.14,.038); break;
    case "bubble": note(155,460,0,.085,.11); note(222,530,.17,.066,.07); break;
    case "chime": note(988,986,0,.6,.043); note(1480,1474,.1,.43,.028); break;
    case "tick": note(780,330,0,.035,.12,"triangle"); note(620,280,.39,.035,.09,"triangle"); break;
    case "hollow": note(118,87,0,.75,.07); note(180,174,.09,.55,.032); break;
    case "surf": note(610,425,0,.24,.027); note(480,540,.25,.14,.021); break;
  }
}
function stopWater() {
  if (!water) return;
  const { source, lfo, depth, filter, bus, timer } = water;
  water = null;
  clearInterval(timer);
  source.stop(); lfo.stop();
  for (const node of [source,lfo,depth,filter,bus]) node.disconnect();
}
function updateWater() {
  if (!canPlay() || !ambience || !inGame()) { stopWater(); return; }
  if (water) return;
  const [cutoff,rate,level,kind] = habitats[habitat];
  const source = ctx.createBufferSource();
  waterNoise ||= noiseBuffer(2.8);
  source.buffer = waterNoise;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const lfo = ctx.createOscillator(), depth = ctx.createGain(), bus = ctx.createGain();
  lfo.frequency.value = rate;
  depth.gain.value = cutoff * .42;
  lfo.connect(depth).connect(filter.frequency);
  bus.gain.value = level;
  source.connect(filter).connect(bus).connect(master);
  const timer = setInterval(() => { if (canPlay() && ambience) accent(kind, bus); }, kind === "tick" ? 1000 : 3800);
  water = { source,lfo,depth,filter,bus,timer };
  source.start(); lfo.start();
}
// The rendered file has a second of musical material on both sides of the
// 32-bar phrase. Loop inside it, away from MP3 encoder and decoder padding.
const loopSeconds = 96;
let track, loading, player, musicGain, startedAt = 0, offset = 0;
let paused = false, retryTimer, lastRetry = 0;
function stopMusic() {
  if (!player) return;
  offset = (ctx.currentTime - startedAt) % loopSeconds;
  player.stop();
  player.disconnect();
  musicGain.disconnect();
  player = musicGain = null;
}
function updateMusic() {
  if (!enabled || !music) { stopMusic(); return; }
  if (!canPlay() || player || loading) return;
  if (!track) {
    const decoder = ctx;
    loading = fetch("./assets/audio/harbor.mp3")
      .then(response => {
        if (!response.ok) throw new Error("Music " + response.status);
        return response.arrayBuffer();
      })
      .then(bytes => decoder.decodeAudioData(bytes))
      .then(buffer => {
        if (buffer.duration < loopSeconds + 1) throw new Error("Incomplete music");
        track = buffer;
      })
      .catch(() => { lastRetry = Date.now(); })
      .finally(() => { loading = null; if (track) updateMusic(); });
    return;
  }
  player = ctx.createBufferSource();
  player.buffer = track;
  player.loopStart = 1;
  player.loopEnd = 1 + loopSeconds;
  player.loop = true;
  musicGain = ctx.createGain();
  musicGain.gain.setValueAtTime(0, ctx.currentTime);
  musicGain.gain.linearRampToValueAtTime(.42, ctx.currentTime + .36);
  player.connect(musicGain).connect(master);
  startedAt = ctx.currentTime - offset;
  player.start(0, 1 + offset);
}
function syncAudio() {
  if (!ctx) return;
  master.gain.setTargetAtTime(canPlay() ? volume : 0, ctx.currentTime, .015);
  updateWater();
  if (track || !lastRetry || Date.now()-lastRetry > 5000) updateMusic();
}
function discardContext() {
  const previous = ctx;
  if (!previous) return;
  previous.removeEventListener("statechange", stateChanged);
  stopWater();
  stopMusic();
  master.disconnect();
  ctx = master = waterNoise = null;
  if (previous.state !== "closed") previous.close().catch(() => {});
}
function stateChanged() {
  syncAudio();
  if (enabled && !document.hidden && !paused && ctx?.state === "interrupted") restoreAudio();
}
export function unlockAudio() {
  if (!enabled || document.hidden || paused) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (ctx?.state === "closed") discardContext();
  if (!ctx) {
    // WebKit's ambient audio session can follow the iPad silent switch.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    try { ctx = new Audio(); } catch { return; }
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    ctx.addEventListener("statechange", stateChanged);
  }
  // Resume synchronously in a trusted touchend/click, including when iOS
  // reports "interrupted" after a phone call or a trip to the home screen.
  if (ctx.state !== "running") ctx.resume().then(syncAudio).catch(() => {});
  else syncAudio();
}
function restoreAudio() {
  if (document.hidden || paused || !enabled || !ctx) return;
  unlockAudio();
  clearTimeout(retryTimer);
  const current = ctx, clock = ctx.currentTime;
  retryTimer = setTimeout(() => {
    if (current !== ctx || document.hidden || paused || !enabled) return;
    if (current.state === "running" && current.currentTime > clock) return;
    // Some WebKit versions resume with a stalled rendering clock. Rebuild
    // once. If autoplay blocks this, the next real tap resumes the new graph.
    discardContext();
    unlockAudio();
  }, 900);
}
function background() {
  clearTimeout(retryTimer);
  if (!ctx) return;
  syncAudio();
  ctx.suspend().then(() => {
    if (!document.hidden && !paused) restoreAudio();
  }).catch(() => {});
}
function tone(hz, endHz, delay, duration, strength, type = "sine", destination = master) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(endHz, start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(strength, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(envelope).connect(destination);
  osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
  osc.start(start); osc.stop(start + duration + 0.01);
}
function swish(delay, duration, from, to, strength) {
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(duration);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(strength, start);
  envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
  source.connect(filter).connect(envelope).connect(master);
  source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  source.start(start);
}
export function sound(cue, rank = 0) {
  if (!canPlay()) {
    if (enabled && !paused && !document.hidden && ctx && ctx.state !== "closed" && navigator.userActivation?.isActive) {
      ctx.resume().then(() => { if (canPlay()) sound(cue, rank); }).catch(() => {});
    }
    return;
  }
  switch (cue) {
    case "cast":
      swish(0, .36, 580, 3100, .88);
      tone(280,760,.015,.18,.15,"triangle");
      break;
    case "splash": swish(0, 0.27, 1600, 330, 0.58); tone(280, 85, 0.015, 0.19, 0.29); break;
    case "bite": tone(640, 860, 0, 0.12, 0.23); tone(850, 1040, 0.13, 0.12, 0.18); break;
    case "reel":
      tone(330 + 470*rank, 160, 0, .058, .19, "triangle");
      swish(.01, .047, 2300, 730, .26);
      break;
    case "warning":
      tone(390, 620, 0, .12, .17, "triangle");
      tone(480, 810, .14, .12, .17, "triangle");
      break;
    case "perfect":
      [880, 1175, 1760].forEach((hz, i) => tone(hz, hz*1.02, i*.06, .28, .21));
      break;
    case "catch":
      if (rank >= 2) {
        const finale = [1319,1568,1976,2093,2637];
        finale.slice(0,rank-1).forEach((hz,i) => tone(hz,hz,.34+i*.075,.4,.085));
      }
      [523, 659, 784, 1047].slice(0, rank > 1 ? 4 : 3).forEach((hz, i) => tone(hz, hz * 1.01, i * 0.085, 0.32, 0.23, "triangle"));
      break;
    case "escape": swish(0, 0.22, 1100, 210, 0.48); tone(310, 120, 0.05, 0.26, 0.18); break;
    case "page": swish(0,.085,1900,600,.22); tone(320,240,.02,.045,.055,"triangle"); break;
    case "travel": tone(294,440,0,.14,.12,"triangle"); tone(587,580,.11,.20,.095); break;
    case "inspect": tone(430 + rank*60,550 + rank*65,0,.11,.12); tone(825 + rank*50,810 + rank*50,.08,.16,.07); break;
    case "quest": [392,494,587].forEach((n,i) => tone(n,n,i*.07,.16,.13,"triangle")); break;
    case "podium": [392,523,659,784].forEach((n,i) => tone(n,n*1.004,i*.085,.25,.15,"triangle")); break;
    case "reward": [659,831,988,1319].forEach((n,i) => tone(n,n,i*.1,.31,.14)); break;
    case "coin": tone(880, 880, 0, 0.15, 0.15); tone(1320, 1320, 0.09, 0.25, 0.14); break;
  }
}
export function settings() { return { enabled, ambience, music, volume }; }
export function setAudio(key, value) {
  if (key === "enabled") {
    enabled = value;
    if (enabled && volume === 0) {
      volume = .65;
      localStorage.setItem("club.audio.volume", String(volume));
    }
  }
  if (key === "ambience") ambience = value;
  if (key === "music") music = value;
  if (key === "volume") volume = value;
  localStorage.setItem("club.audio." + key, key === "volume" ? String(value) : value ? "on" : "off");
  if (enabled) unlockAudio();
  syncAudio();
  document.dispatchEvent(new Event("club-audio"));
}
for (const event of ["pointerdown","touchend","click","keydown"]) {
  document.addEventListener(event, unlockAudio, {capture:true,passive:true});
}
document.addEventListener("visibilitychange", () => document.hidden ? background() : restoreAudio());
window.addEventListener("pagehide", () => { paused = true; background(); });
window.addEventListener("pageshow", () => { paused = false; restoreAudio(); });
window.addEventListener("focus", restoreAudio);
document.addEventListener("club-route", updateWater);
