import { slack, overload } from "./battle.js";
import { fishHP } from "./fish-rules.js";
import { sound } from "./audio.js";
import { poseRod } from "./rod.js";
import { reducedMotion } from "./ui.js";

const $ = id => document.getElementById(id);
const scene = $("scene");
const button = $("actionButton");
const track = $("tensionBar");
const health = $("fishHealth");
const healthCue = $("fishHealthCue");
const phaseHint = $("phaseHint");
const flash = $("battleFlash");
let clearFlash;
const messages = {
  dead: "ดึงขึ้นฝั่ง",
  swim: "ดึง",
  strain: "ค่อยดึง",
  feint: "ค่อยดึง",
  warning: "ปล่อย!",
  rush: "ผ่อนสาย",
  rest: "รีบดึง!"
};
const percent = n => (n * 100).toFixed(2) + "%";

function hint(b) {
  if (b.move === "dead") return messages.dead;
  if (b.reaction > 0) return "กดค้าง";
  if (b.tension >= overload) return "ปล่อย!";
  if (b.tension <= slack) return "รีบดึง!";
  if (b.move === "warning") return b.holding ? messages.warning : "รอก่อน";
  if (b.move === "rush") return messages.rush;
  if (b.tension > b.greenEnd) return "ผ่อนสาย";
  if (b.counter && b.move === "rest") return "ดึงเลย!";
  return messages[b.move];
}

export function resetBattleView() {
  health.hidden = true;
  $("lineEnd").style.removeProperty("transform");
  scene.style.removeProperty("--fish-x");
  scene.style.removeProperty("--fish-y");
  delete scene.dataset.move;
  button.removeAttribute("aria-pressed");
  delete button.dataset.ease;
  if (flash.dataset.tone === "perfect") {
    clearFlash = setTimeout(() => { flash.hidden = true; }, 600);
  } else flash.hidden = true;
  phaseHint.hidden = false;
  healthCue.textContent = "";
  delete healthCue.dataset.cue;
  button.setAttribute("aria-describedby", "phaseHint");
}

export function battleView(b, splash) {
  let lastMove, lastCue, lastDanger = false, perfects = 0;
  let reelAt = 0, splashAt = 0, perfectUntil = 0, vibrateAt = 0;
  clearTimeout(clearFlash);
  flash.textContent = "";
  flash.hidden = true;
  const title = `Lv.${b.tier + 1} · เย่อเบ็ด`;
  $("phaseTitle").textContent = title;
  track.style.setProperty("--slack", percent(slack));
  track.style.setProperty("--red", percent(overload));
  health.hidden = false;
  phaseHint.hidden = true;
  button.setAttribute("aria-describedby", "fishHealthCue");

  return function render() {
    const reduced = reducedMotion();
    const rush = b.move === "rush", warning = b.move === "warning";
    const dead = b.move === "dead";
    // Keep the last rod pose and marker in place while the catch bar fills.
    if (lastMove !== "dead") {
      const x = reduced ? .53 : .53 + b.offset*.13;
      const y = reduced ? .73 : .73 + b.progress*.07 + Math.sin(b.time*5)*.013;
      const shake = !reduced && (warning || rush) ? Math.sin(b.time*76)*.011 : 0;
      poseRod("reeling", b.tension, { x,y,shake, direction:b.direction, tier:b.tier });
      $("lineEnd").style.transform = `translate(${percent(x)},${percent(y)})`;
      scene.style.setProperty("--fish-x", percent(x));
      scene.style.setProperty("--fish-y", percent(y));
      track.style.setProperty("--start", percent(b.greenStart));
      track.style.setProperty("--end", percent(b.greenEnd));
    }
    const hp = fishHP(b);
    if (health.getAttribute("aria-valuenow") !== String(hp)) {
      health.setAttribute("aria-valuenow", hp);
      health.dataset.level = !hp ? "dead" : hp <= 30 ? "low" : hp <= 60 ? "hurt" : "healthy";
      health.style.setProperty("--hp", hp + "%");
      $("fishHealthValue").textContent = hp + " HP";
    }

    const tight = !dead && b.tension >= overload;
    const danger = tight || (!dead && b.tension <= slack);
    const cue = hint(b);
    const tone = dead ? "normal" : danger || warning || rush || cue === "ผ่อนสาย" ? "alert" :
      b.counter && b.move === "rest" ? "bonus" : ["strain", "feint"].includes(b.move) ? "careful" : "normal";
    if (healthCue.dataset.cue !== tone) healthCue.dataset.cue = tone;
    if (cue !== lastCue) {
      healthCue.textContent = cue;
      $("liveCast").textContent = lastCue ? cue : title + " " + cue;
      lastCue = cue;
    }
    if (b.move !== lastMove) {
      scene.dataset.move = b.move;
      if (warning) sound("warning");
      if (rush) sound("splash");
      lastMove = b.move;
    }
    if (tight && !lastDanger && !reduced && b.time >= vibrateAt) {
      navigator.vibrate?.(30);
      vibrateAt = b.time + .7;
    }
    lastDanger = tight;
    if (b.holding && b.time >= reelAt) {
      sound("reel", b.tension);
      reelAt = b.time + .21 - .14*b.tension;
    }
    if (perfects !== b.perfects) {
      perfects = b.perfects;
      perfectUntil = b.time + .74;
      sound("perfect");
      $("liveCast").textContent = "PERFECT!";
      splash(true);
    }
    // Guidance lives by the moving HP bar; keep the scene flash for earned Perfects only.
    const label = !dead && b.time < perfectUntil ? "PERFECT!" : "";
    if (flash.textContent !== label) {
      flash.textContent = label;
      flash.dataset.tone = label ? "perfect" : "";
      flash.hidden = !label;
    }
    const ease = tight || ((warning || rush) && !danger);
    const pullLabel = ease ? (b.holding ? "ปล่อยเลย!" : "ผ่อนสายอยู่") :
      b.holding ? "กำลังดึง" : "กดค้างดึง";
    if ($("pullLabel").textContent !== pullLabel) {
      $("pullLabel").textContent = pullLabel;
      button.dataset.ease = String(ease);
    }
    const held = String(b.holding);
    if (button.getAttribute("aria-pressed") !== held) {
      button.setAttribute("aria-pressed", held);
    }
    const progress = Math.floor(b.progress * 100);
    if ($("catchBar").value !== progress) {
      $("catchBar").value = progress;
      $("catchPercent").textContent = progress + "%";
    }
    const value = Math.round(b.tension*100);
    if (track.getAttribute("aria-valuenow") !== String(value)) {
      track.setAttribute("aria-valuenow", value);
      $("tensionPercent").textContent = value + "%";
    }
    $("tensionMarker").style.left = percent(b.tension);
    $("dangerTimer").style.transform = `scaleX(${Math.min(1,b.danger)})`;
    $("meter").classList.toggle("danger", danger);
    $("meter").classList.toggle("green", b.tension >= b.greenStart && b.tension <= b.greenEnd);

    if (!reduced && hp && b.time > 0 && b.time >= splashAt && (rush || b.move === "strain" || b.holding && b.move === "swim")) {
      splash(rush);
      splashAt = b.time + (rush ? .15 : b.move === "strain" ? .45 : .85);
    }
  };
}
