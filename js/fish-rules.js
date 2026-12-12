import { fishData } from "./fish-data.js";

// Older saves have no HP. Keep their full sale value.
export const fishHP = fish => Number.isFinite(fish.hp) ? Math.max(0, Math.min(100, Math.ceil(fish.hp))) : 100;
export const deadPricePercent = 50;

// The multiplier affects landed weight; the third value is the existing relative
// draw weight, not a percentage. Keep the two concepts independent.
export const fishStatuses = Object.freeze([
  ["ธรรมดา", 5, 80], ["ทอง", 7, 6], ["มรกต", 10, 5],
  ["เพชร", 14, 3.999], ["คริสตัล", 19, 1], ["สายรุ้ง", 25, 0.001]
].map(Object.freeze));

// Only active, catchable species determine equipment ceilings. Archived catches
// retain their original recorded weights and never influence new cast limits.
export const maximumBaseWeight = Math.max(...Object.values(fishData).flat().map(fish => fish.maxWeight));
export const maxCatchWeightByStatus = Object.freeze(Object.fromEntries(
  fishStatuses.map(([status, multiplier]) => [status, Number((maximumBaseWeight * multiplier).toFixed(2))])
));
