import { boostBonus } from "./items.js";
import { deadPricePercent, fishHP } from "./fish-rules.js";

const priceRates = {
  common: [6, 0.85], rare: [8, 0.83], epic: [12, 0.80], legendary: [18, 0.78],
  mythical: [24, 0.75], secret: [34, 0.73], cosmic: [5, 0.85]
};
export function priceOf(fish) {
  const [base, exponent] = priceRates[fish.rarity] || priceRates.common;
  const multiplier = 1 + boostBonus(fish.boosts, "money") / 100;
  const condition = fishHP(fish) === 0 ? deadPricePercent / 100 : 1;
  return base * Math.max(0, Number(fish.weight) || 0) ** exponent * multiplier * condition;
}
export function perfectXPPercent(perfects = 0) {
  return Number.isSafeInteger(perfects) && perfects > 0 ? Math.min(6, perfects) * 5 : 0;
}
export function catchXP(fish, perfects = 0) {
  const multiplier = { common: 4, rare: 3, epic: 2 }[fish.rarity] || 1;
  // Keep the early curve. Above 2 t the reward still increases with the
  // actual catch weight, with a continuous slope at the transition.
  const threshold = 2000;
  const weightForXP = fish.weight <= threshold ? fish.weight
    : 2 * Math.sqrt(threshold * fish.weight) - threshold;
  const xp = Math.max(1, Math.floor(weightForXP * 0.5)) * multiplier;
  const base = Math.ceil(xp * (1 + boostBonus(fish.boosts, "xp") / 100));
  // Award on landing only; apply to catch XP, not quest XP or rank points.
  return base + Math.ceil(base * perfectXPPercent(perfects) / 100);
}
