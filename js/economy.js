import { boostBonus } from "./items.js";
import { deadPricePercent, fishHP, WEIGHT_VERSION } from "./fish-rules.js";

// A one-time museum discovery, independent of the specimen's sale price.
export const firstCatchGold = Object.freeze({
  common: 25, rare: 50, epic: 150, legendary: 500,
  mythical: 1500, secret: 5000, cosmic: 15000
});

// An unsold fish keeps its market even after a reload or cloud restore.
const legacyRates = {
  common: [6, 0.85], rare: [8, 0.83], epic: [12, 0.80], legendary: [18, 0.78],
  mythical: [24, 0.75], secret: [34, 0.73], cosmic: [5, 0.85]
};
const priceRates = {
  common: [30, 0.85], rare: [32, 0.83], epic: [40, 0.80], legendary: [56, 0.78],
  mythical: [72, 0.75], secret: [100, 0.73], cosmic: [115, 0.73]
};
export function priceOf(fish) {
  const rates = fish.weightVersion === WEIGHT_VERSION ? priceRates : legacyRates;
  const [base, exponent] = rates[fish.rarity] || rates.common;
  const multiplier = 1 + boostBonus(fish.boosts, "money") / 100;
  const condition = fishHP(fish) === 0 ? deadPricePercent / 100 : 1;
  return base * Math.max(0, Number(fish.weight) || 0) ** exponent * multiplier * condition;
}
export function perfectXPPercent(perfects = 0) {
  return Number.isSafeInteger(perfects) && perfects > 0 ? Math.min(6, perfects) * 5 : 0;
}
export function catchXP(fish, perfects = 0) {
  const multiplier = { common: 4, rare: 3, epic: 2 }[fish.rarity] || 1;
  // Same XP per relative load on both sides of the new 400 kg soft cap.
  const current = fish.weightVersion === WEIGHT_VERSION;
  const threshold = current ? 400 : 2000;
  const weightForXP = fish.weight <= threshold ? fish.weight
    : 2 * Math.sqrt(threshold * fish.weight) - threshold;
  const xp = Math.max(1, Math.floor(weightForXP * (current ? 2.5 : 0.5))) * multiplier;
  const base = Math.ceil(xp * (1 + boostBonus(fish.boosts, "xp") / 100));
  // Award on landing only; apply to catch XP, not quest XP or rank points.
  return base + Math.ceil(base * perfectXPPercent(perfects) / 100);
}
