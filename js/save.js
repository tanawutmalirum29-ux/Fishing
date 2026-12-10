import { rarityKeys, speciesByName, retiredSpeciesByName } from "./locations.js";

export function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
}
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const valueOf = n => n && typeof n === "object" && "value" in n ? n.value : n;
const listOf = list => Array.isArray(list) ? list : [];
function load() {
  const raw = stored("gameData", {});
  return {
    ...raw,
    playerId: raw.playerId || "P" + Math.floor(Math.random() * 1e8).toString().padStart(8, "0"),
    money: finite(raw.money, 1500),
    totalCasts: { value: finite(valueOf(raw.totalCasts)) },
    totalWeight: { value: finite(valueOf(raw.totalWeight)) },
    heaviestFish: { value: valueOf(raw.heaviestFish) || null },
    currentXP: finite(raw.currentXP), currentLevel: Math.max(1, finite(raw.currentLevel, 1)),
    inventory: listOf(raw.inventory).map(fish => fish.id ? fish : { ...fish, id: makeId() }),
    recentCatches: listOf(raw.recentCatches),
    museum: raw.museum || {},
    // This opt-in preference is saved with the account; old saves start OFF.
    autoSell: {
      enabled: raw.autoSell?.enabled === true,
      maxRarity: rarityKeys.includes(raw.autoSell?.maxRarity) ? raw.autoSell.maxRarity : "common"
    }
  };
}

export let game = load();
function persist() {
  localStorage.setItem("gameData", JSON.stringify(game));
  window.gameAuth?.syncGameState?.(game);
}
export function refreshGame() {
  game = load();
  document.dispatchEvent(new Event("club-save"));
}

// Serialize wallet/inventory changes across tabs and always read the latest balance.
export function changeSave(edit) {
  function change() {
    game = load();
    const result = edit(game);
    persist();
    document.dispatchEvent(new Event("club-save"));
    return result;
  }
  return navigator.locks ? navigator.locks.request("fishing-game-save", change) : Promise.resolve(change());
}
export const saveReady = changeSave(() => {});
window.addEventListener("storage", event => {
  if (event.key === "gameData" || event.key === null) refreshGame();
});
window.addEventListener("pageshow", event => { if (event.persisted) refreshGame(); });

export const xpForLevel = level => Math.floor(50 * level * (level + 1));
export function awardXP(state, amount) {
  state.currentXP += amount;
  while (state.currentXP >= xpForLevel(state.currentLevel)) {
    state.currentXP -= xpForLevel(state.currentLevel);
    state.currentLevel++;
  }
}
export function pay(cost) {
  return changeSave(state => {
    if (state.money < cost) return false;
    state.money -= cost;
    return true;
  });
}

// The chosen tier is inclusive: common through the selected rarity.
export function autoSellEligible(setting, rarity) {
  const tier = rarityKeys.indexOf(setting?.maxRarity);
  const candidate = rarityKeys.indexOf(rarity);
  return setting?.enabled === true && tier >= 0 && candidate >= 0 && candidate <= tier;
}
export function configureAutoSell(next) {
  if (typeof next?.enabled !== "boolean" || !rarityKeys.includes(next.maxRarity))
    return Promise.reject(new TypeError("Invalid auto-sell setting"));
  return changeSave(state => {
    state.autoSell = { enabled: next.enabled, maxRarity: next.maxRarity };
    return { ...state.autoSell };
  });
}
export function recordCatch(state, fish) {
  const { barSpeed, ...specimen } = fish;
  const catchItem = { ...specimen, id: makeId() };
  if (autoSellEligible(state.autoSell, catchItem.rarity)) {
    // Same pricing as a manual sale, in the very same save transaction.
    // Only this newly landed fish is sold; existing inventory is untouched.
    state.money += priceOf(catchItem);
  } else {
    state.inventory.push(catchItem);
  }
  state.recentCatches = [catchItem, ...state.recentCatches].slice(0, 3);
  state.totalCasts.value++;
  state.totalWeight.value += fish.weight;
  if (!state.heaviestFish.value || fish.weight > state.heaviestFish.value.weight) {
    state.heaviestFish.value = catchItem;
  }
  const entry = state.museum[fish.name] || { count: 0, heaviest: 0 };
  entry.count++;
  if (fish.weight > entry.heaviest || !entry.lastCaught) {
    entry.heaviest = Math.max(entry.heaviest, fish.weight);
    entry.lastCaught = new Date().toISOString();
  }
  state.museum[fish.name] = entry;
  const multiplier = { common: 4, rare: 3, epic: 2 }[fish.rarity] || 1;
  const xp = Math.max(1, Math.floor(fish.weight * 0.5)) * multiplier;
  awardXP(state, xp);
  return xp;
}

const priceRates = {
  common: [6, 0.85], rare: [8, 0.83], epic: [12, 0.80], legendary: [18, 0.78],
  mythical: [24, 0.75], secret: [34, 0.73], cosmic: [5, 0.85]
};
export function priceOf(fish) {
  const [base, exponent] = priceRates[fish.rarity] || priceRates.common;
  return base * Math.max(0, Number(fish.weight) || 0) ** exponent;
}
export function sellFish(ids) {
  const selected = new Set(ids);
  return changeSave(state => {
    const sold = state.inventory.filter(fish => selected.has(fish.id));
    const earnings = sold.reduce((sum, fish) => sum + priceOf(fish), 0);
    state.inventory = state.inventory.filter(fish => !selected.has(fish.id));
    state.money += earnings;
    return { count: sold.length, earnings };
  });
}
export function museumDiscoveryCounts() {
  const names = Object.keys(game.museum);
  const active = names.filter(name => speciesByName.has(name)).length;
  return { active, archived: names.length - active };
}
export function museumFish() {
  return Object.entries(game.museum).map(([name, record]) => {
    const species = speciesByName.get(name) || retiredSpeciesByName.get(name);
    return { ...species, ...record, name, rarity: species?.rarity || record.rarity || "common",
      retired: !speciesByName.has(name) };
  });
}

// Even-hour gifts use the same keys as the original game.
export function claimTimeBonus(now = new Date()) {
  return changeSave(state => {
    const day = now.toDateString();
    const hour = now.getHours();
    const previousDay = localStorage.getItem("lastCheckDate");
    const previousHour = Number(localStorage.getItem("lastCheckTime") ?? -1);
    const start = !previousDay ? hour : previousDay === day ? previousHour + 1 : 0;
    let reward = 0;
    for (let h = start; h < hour; h++) if (h % 2 === 0) reward += 500;
    const key = hour + " " + day;
    if (hour % 2 === 0 && localStorage.getItem("lastBonusTime") !== key) {
      reward += 500;
      localStorage.setItem("lastBonusTime", key);
    }
    localStorage.setItem("lastCheckDate", day);
    localStorage.setItem("lastCheckTime", String(hour));
    state.money += reward;
    return reward;
  });
}
