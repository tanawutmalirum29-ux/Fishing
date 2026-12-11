export const riftWater = { id:"rift", name:"ห้วงสมุทรต้องห้าม", habitat:"ซากวิหารใต้สมุทร", icon:"water" };
export const riftRates = { epic:75, legendary:20, mythical:4, secret:0.9, cosmic:0.1 };
export const riftSpecies = [
  ["ปลาสิงโตปะการังหยก","epic",30,260,"rift-jade-lionfish"],
  ["กระเบนจันทร์มุก","epic",65,400,"rift-moon-manta"],
  ["ม้าน้ำมงกุฎอำพัน","legendary",120,800,"rift-amber-seahorse"],
  ["ปลาไหลริบบิ้นดารา","mythical",180,1300,"rift-star-eel"],
  ["ปลาโคมผลึกสนธยา","secret",280,1950,"rift-crystal-angler"],
  ["ซีลาแคนท์โอปอลจักรวาล","cosmic",350,2600,"rift-opal-coelacanth"]
].map(([name,rarity,minWeight,maxWeight,portrait]) => ({ name,rarity,minWeight,maxWeight,portrait,location:riftWater.id }));
export const RIFT_COST = 3;
export const RIFT_ATTEMPTS = 10;
export const RIFT_DURATION = 86400000;
export function riftOpen(run, now = Date.now()) {
  return !!run && now < run.expiresAt && (run.left > 0 || run.attempt?.phase === "active");
}
// Preserve the gear-eligible mass within each tier, then allocate exactly
// the advertised tier probabilities. Refuse gear with an impossible tier.
export function weightRiftPool(pool) {
  const totals = {};
  let previous = 0;
  for (const pair of pool.pairs) {
    const tier = pair.fish.rarity;
    totals[tier] = (totals[tier] || 0) + pair.cumulative - previous;
    previous = pair.cumulative;
  }
  if (!Object.keys(riftRates).every(tier => totals[tier] > 0)) return { ...pool, pairs:[], total:0 };
  previous = 0;
  let total = 0;
  for (const pair of pool.pairs) {
    const mass = pair.cumulative - previous;
    previous = pair.cumulative;
    total += mass * riftRates[pair.fish.rarity] / totals[pair.fish.rarity];
    pair.cumulative = total;
  }
  return { ...pool,total };
}
