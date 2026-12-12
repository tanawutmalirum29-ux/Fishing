import { dealQuests, questFishName } from "./quest/questData.js";
import { awardXP, changeSave, game, stored } from "./save.js";
import { speciesByName } from "./locations.js";

export const rerollDelay = 5 * 60 * 1000;
export function quests(state = game,location = localStorage.getItem("lastLocation")) {
  const list = stored("quests", []);
  const saved = Array.isArray(list) ? list : [];
  // Keep earned progress and its original payout. Replace retired species
  // and unstarted catalog tasks without consuming the player's reroll.
  const active = saved.map(q => {
    if (!q || q.completed) return null;
    const name = questFishName(q);
    if (name && !speciesByName.has(name)) return null;
    if (Number.isInteger(q.id) && q.id > 0 && !q.progress) return null;
    return q;
  });
  if (active.length && active.every(Boolean)) return active;
  const next = dealQuests(state,location,active);
  localStorage.setItem("quests",JSON.stringify(next));
  return next;
}
export function rerollRemaining() {
  return Math.max(0, Number(localStorage.getItem("lastQuestReroll") || 0) + rerollDelay - Date.now());
}
export function reroll() {
  return changeSave(state => {
    if (rerollRemaining() > 0) return false;
    localStorage.setItem("quests", JSON.stringify(dealQuests(state,localStorage.getItem("lastLocation"))));
    localStorage.setItem("lastQuestReroll", String(Date.now()));
    return true;
  });
}
const fieldByType = {
  catchRarity: "rarity", catchFishName: "fishName", catchLocation: "location", catchStatus: "status"
};
function matches(q, fish) {
  if (q.type === "catchCount") return true;
  if (q.type === "catchWeight") return fish.weight >= q.minWeight;
  if (q.type === "multi") return q.conditions.every(({field, op, value}) => {
    const actual = fish[field];
    if (op === "=") return actual === value;
    if (op === ">=") return actual >= value;
    if (op === "<=") return actual <= value;
    if (op === ">") return actual > value;
    return op === "<" && actual < value;
  });
  const field = fieldByType[q.type];
  return field && q[field] === fish[field];
}
// Called within the same save transaction as a landed fish.
export function progressCatch(state, catchItem) {
  const fish = { ...catchItem, fishName: catchItem.name };
  const tasks = quests(state,fish.location);
  let completed = 0;
  tasks.forEach(q => {
    if (q.completed || !matches(q, fish)) return;
    q.progress = (q.progress || 0) + (q.sumWeight ? fish.weight : 1);
    if (q.progress < q.target) return;
    state.money += q.rewardMoney || 0;
    awardXP(state, q.rewardXP || 0);
    q.completed = true;
    completed++;
  });
  localStorage.setItem("quests", JSON.stringify(completed ? dealQuests(state,fish.location,tasks) : tasks));
  state.completedDockQuests = (state.completedDockQuests || 0) + completed;
  return completed;
}
