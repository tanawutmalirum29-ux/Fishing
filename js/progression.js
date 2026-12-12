import { generateAllQuests } from "./quest/questData.js";
import { awardXP, changeSave, stored } from "./save.js";
import { speciesByName } from "./locations.js";

// Avoid allocating the active quest pool at game startup on low-memory iPads.
// Build the same stable-ID pool only when a quest is actually requested.
let pool;
function getPool() { return pool ||= generateAllQuests(); }
export const rerollDelay = 5 * 60 * 1000;
function pickQuest(used) {
  // An index into a large generated pool is cheaper than sorting the whole pool.
  const list = getPool();
  let index = Math.floor(Math.random() * list.length);
  while (used.has(list[index].id)) index = (index + 1) % list.length;
  return { ...list[index], progress: 0, completed: false };
}
function dealQuests() {
  const used = new Set();
  return Array.from({length: 8}, () => {
    const q = pickQuest(used);
    used.add(q.id);
    return q;
  });
}
export function quests() {
  const list = stored("quests", []);
  if (Array.isArray(list) && list.length) {
    // Remove unavailable species quests, without rewarding or resetting other
    // quests or their reroll cooldown.
    const isRetired = q => (q.type === "catchFishName" && !speciesByName.has(q.fishName))
      || (q.type === "multi" && q.conditions?.some(c => c.field === "fishName" && c.op === "=" && !speciesByName.has(c.value)));
    localStorage.removeItem?.("retiredFishQuests");
    if (!list.some(isRetired)) return list;
    const used = new Set(list.map(q => q.id));
    const next = list.map(q => {
      if (!isRetired(q)) return q;
      const fresh = pickQuest(used);
      used.add(fresh.id);
      return fresh;
    });
    localStorage.setItem("quests", JSON.stringify(next));
    return next;
  }
  const fresh = dealQuests();
  localStorage.setItem("quests", JSON.stringify(fresh));
  return fresh;
}
export function rerollRemaining() {
  return Math.max(0, Number(localStorage.getItem("lastQuestReroll") || 0) + rerollDelay - Date.now());
}
export function reroll() {
  return changeSave(() => {
    if (rerollRemaining() > 0) return false;
    localStorage.setItem("quests", JSON.stringify(dealQuests()));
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
  const tasks = quests();
  const used = new Set(tasks.map(q => q.id));
  let completed = 0;
  tasks.forEach((q, index) => {
    if (q.completed || !matches(q, fish)) return;
    q.progress = (q.progress || 0) + (q.sumWeight ? fish.weight : 1);
    if (q.progress < q.target) return;
    state.money += q.rewardMoney || 0;
    awardXP(state, q.rewardXP || 0);
    const next = pickQuest(used);
    used.add(next.id);
    tasks[index] = next;
    completed++;
  });
  localStorage.setItem("quests", JSON.stringify(tasks));
  state.completedDockQuests = (state.completedDockQuests || 0) + completed;
  return completed;
}
