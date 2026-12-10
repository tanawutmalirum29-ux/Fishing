const read = key => localStorage.getItem("club.audio." + key);
let enabled = read("enabled") !== "off";
let ambience = read("ambience") !== "off";
let volume = Math.max(0, Math.min(1, Number(read("volume") ?? 0.48)));
let ctx, master, water, waterNoise;
const inGame = () => document.body.dataset.page === "game";
const canPlay = () => enabled && ctx?.state === "running" && !document.hidden;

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
function updateWater() {
  if (canPlay() && ambience && inGame() && !water) {
    water = ctx.createBufferSource();
    waterNoise ||= noiseBuffer(2.8);
    water.buffer = waterNoise;
    water.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 780;
    const gain = ctx.createGain();
    gain.gain.value = 0.115;
    water.connect(filter).connect(gain).connect(master);
    water.onended = () => { filter.disconnect(); gain.disconnect(); };
    water.start();
  } else if ((!canPlay() || !ambience || !inGame()) && water) {
    water.stop(); water.disconnect(); water = null;
  }
}
export function unlockAudio() {
  if (!enabled || document.hidden) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!ctx) {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    ctx.addEventListener("statechange", updateWater);
  }
  if (ctx.state === "suspended") ctx.resume().then(updateWater).catch(() => {});
  else updateWater();
}
function tone(hz, endHz, delay, duration, strength, type = "sine") {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(endHz, start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(strength, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(envelope).connect(master);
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
  if (!canPlay()) return;
  switch (cue) {
    case "cast": swish(0, 0.28, 660, 2900, 0.65); break;
    case "splash": swish(0, 0.27, 1600, 330, 0.58); tone(280, 85, 0.015, 0.19, 0.29); break;
    case "bite": tone(640, 860, 0, 0.12, 0.23); tone(850, 1040, 0.13, 0.12, 0.18); break;
    case "reel":
      for (let i = 0; i < 4; i++) tone(230 + 30 * i, 160, i * 0.036, 0.035, 0.13, "triangle");
      break;
    case "catch":
      [523, 659, 784, 1047].slice(0, rank > 1 ? 4 : 3).forEach((hz, i) => tone(hz, hz * 1.01, i * 0.085, 0.32, 0.23, "triangle"));
      break;
    case "escape": swish(0, 0.22, 1100, 210, 0.48); tone(310, 120, 0.05, 0.26, 0.18); break;
    case "coin": tone(880, 880, 0, 0.15, 0.15); tone(1320, 1320, 0.09, 0.25, 0.14); break;
  }
}
export function settings() { return { enabled, ambience, volume }; }
export function setAudio(key, value) {
  if (key === "enabled") enabled = value;
  if (key === "ambience") ambience = value;
  if (key === "volume") volume = value;
  localStorage.setItem("club.audio." + key, key === "volume" ? String(value) : value ? "on" : "off");
  if (master) master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.015);
  if (enabled) unlockAudio();
  updateWater();
  document.dispatchEvent(new Event("club-audio"));
}
document.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });
document.addEventListener("keydown", unlockAudio, { capture: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && ctx) ctx.suspend().catch(() => {});
  if (!document.hidden && ctx && enabled) unlockAudio();
  updateWater();
});
window.addEventListener("pagehide", () => ctx?.suspend().catch(() => {}));
