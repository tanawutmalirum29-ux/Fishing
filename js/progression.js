import { generateAllQuests } from "./quest/questData.js";
import { awardXP, changeSave, stored } from "./save.js";
import { locationList, retiredSpeciesByName } from "./locations.js";

// Avoid allocating the active quest pool at game startup on low-memory iPads.
// Build the same stable-ID pool only when a quest is actually requested.
let pool;
function getPool() { return pool ||= generateAllQuests(); }
export const rerollDelay = 5 * 60 * 1000;
const dailyChallenges = [
  { id: 1, type: "catchRarity", rarity: "common", target: 150, rewardPoints: 90, desc: "จับปลาระดับธรรมดา 150 ตัว" },
  { id: 2, type: "catchRarity", rarity: "rare", target: 60, rewardPoints: 80, desc: "จับปลาหายาก 60 ตัว" },
  { id: 3, type: "catchLocation", location: "river", target: 100, rewardPoints: 110, desc: "จับปลาในลำธาร 100 ตัว" },
  { id: 4, type: "catchStatus", status: "ทอง", target: 20, rewardPoints: 125, desc: "จับปลาสถานะทอง 20 ตัว" },
  { id: 5, type: "multi", conditions: [{field:"weight",op:">=",value:0.1}], target: 50000, sumWeight: true, rewardPoints: 150, desc: "สะสมน้ำหนักปลาให้ได้ 50,000 กก." },
  { id: 6, type: "multi", conditions: [{field:"rarity",op:"=",value:"rare"},{field:"status",op:"=",value:"ทอง"},{field:"weight",op:">=",value:0.1}], target: 1200, sumWeight: true, rewardPoints: 175, desc: "สะสมน้ำหนักปลาหายากสถานะทอง 1,200 กก." },
  { id: 7, type: "multiLocationRarity", rarity: "rare", targetPerLocation: 10, rewardPoints: 225, desc: "จับปลาหายากให้ได้แหล่งละ 10 ตัว ทุกแหล่งน้ำ" }
];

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
    // Replace only unfinishable species quests; archive progress without granting
    // extra rewards, changing other quests or resetting the reroll cooldown.
    const isRetired = q => (q.type === "catchFishName" && retiredSpeciesByName.has(q.fishName))
      || (q.type === "multi" && q.conditions?.some(c => c.field === "fishName" && c.op === "=" && retiredSpeciesByName.has(c.value)));
    const retired = list.filter(isRetired);
    if (!retired.length) return list;
    const previous = stored("retiredFishQuests", []);
    const history = Array.isArray(previous) ? previous : [];
    const unique = new Map(history.map(q => [q.id + ":" + q.description, q]));
    for (const q of retired) unique.set(q.id + ":" + q.description, q);
    const used = new Set(list.map(q => q.id));
    const next = list.map(q => {
      if (!isRetired(q)) return q;
      const fresh = pickQuest(used);
      used.add(fresh.id);
      return fresh;
    });
    localStorage.setItem("retiredFishQuests", JSON.stringify([...unique.values()]));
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
export function tournament() {
  const old = stored("tournamentData", {});
  const data = { points: 0, leaderboard: [], ...old };
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  if (!data.quests?.length || !(data.lastQuestReset >= midnight.getTime())) {
    for (const q of data.quests || []) {
      if (!q.completed && q.target > 0) data.points += Math.floor(q.rewardPoints * (q.progress || 0) / q.target);
    }
    data.quests = dailyChallenges.map(q => ({ ...q, progress: 0, completed: false }));
    data.lastQuestReset = Date.now();
    saveTournament(data);
  }
  return data;
}
function saveTournament(data) {
  localStorage.setItem("tournamentData", JSON.stringify(data));
  window.gameAuth?.syncTournament?.(data);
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
  const tour = tournament();
  for (const q of tour.quests) {
    if (q.completed) continue;
    const byLocation = q.type === "multiLocationRarity";
    if (byLocation && fish.rarity === q.rarity) {
      q.locationProgress ||= {};
      q.locationProgress[fish.location] = Math.min(q.targetPerLocation, (q.locationProgress[fish.location] || 0) + 1);
      q.progress = Object.values(q.locationProgress).filter(count => count >= q.targetPerLocation).length;
    } else if (matches(q, fish)) {
      q.progress = Number(((q.progress || 0) + (q.sumWeight ? fish.weight : 1)).toFixed(2));
    }
    if (q.progress >= (byLocation ? locationList.length : q.target)) {
      q.completed = true;
      tour.points += q.rewardPoints;
    }
  }
  saveTournament(tour);
  return completed;
}
