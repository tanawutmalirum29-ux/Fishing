import { fishData } from "./fish-data.js";

// Older saves have no HP. Keep their full sale value.
export const fishHP = fish => Number.isFinite(fish.hp) ? Math.max(0, Math.min(100, Math.ceil(fish.hp))) : 100;
export const deadPricePercent = 50;

// Version 2 measures a normal catch in catalogue kilograms. Preserve the
// relative size of special fish and keep the independent roll weights.
export const WEIGHT_VERSION = 2;
export const fishStatuses = Object.freeze([
  ["ธรรมดา", 1, 80], ["ทอง", 1.4, 6], ["มรกต", 2, 5],
  ["เพชร", 2.8, 3.999], ["คริสตัล", 3.8, 1], ["สายรุ้ง", 5, 0.001]
].map(Object.freeze));

// A paid catch can outlive a release (including an escaped Forbidden Sea
// fish). Validate it and replay its fight in the units of the original cast.
export function savedMultiplier(fish) {
  const factor = fishStatuses.find(([name]) => name === fish?.status)?.[1];
  if (!factor) return null;
  return fish.weightVersion === WEIGHT_VERSION ? factor : factor * 5;
}
export function rodForCatch(rod, fish) {
  return fish.weightVersion === WEIGHT_VERSION ? rod : {...rod,min:rod.min*5,max:rod.max*5};
}

// Only active, catchable species determine equipment ceilings. Archived catches
// retain their original recorded weights and never influence new cast limits.
export const maximumBaseWeight = Math.max(...Object.values(fishData).flat().map(fish => fish.maxWeight));
export const maxCatchWeightByStatus = Object.freeze(Object.fromEntries(
  fishStatuses.map(([status, multiplier]) => [status, Number((maximumBaseWeight * multiplier).toFixed(2))])
));
