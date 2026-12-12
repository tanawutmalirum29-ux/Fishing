import { skinRod } from "./equipment.js";
export const SEASON_MS = 14 * 86400000;
const epoch = Date.UTC(2026, 11, 11);
export const seasonId = now => Math.floor((now - epoch) / SEASON_MS);
export const seasonStart = id => epoch + id * SEASON_MS;
export const seasonEnd = id => seasonStart(id + 1);
export const seasonLabel = id => {
  const date = new Date(seasonStart(id));
  const first = Math.max(seasonId(Date.UTC(date.getUTCFullYear(), 0, 1) - 1) + 1,
    date.getUTCFullYear() === 2026 ? 0 : -Infinity);
  return date.getUTCFullYear() + " · S" + String(id >= first ? id - first + 1 : Math.ceil((date - Date.UTC(date.getUTCFullYear(),0,1) + 1) / SEASON_MS)).padStart(2,"0");
};

const fishRP = { common:5, rare:6, epic:8, legendary:12, mythical:15, secret:30, cosmic:45 };
const statusRP = { ธรรมดา:0, ทอง:1, มรกต:2, เพชร:3, คริสตัล:4, สายรุ้ง:6 };
export const missions = [
  { field:"species", target:5, rp:100, name:"จับปลา 5 สายพันธุ์ต่างกัน" },
  { field:"landed", target:100, rp:150, name:"จับปลาสำเร็จ 100 ตัว" },
  { field:"rare", target:30, rp:150, name:"จับปลาหายากขึ้นไป 30 ตัว" },
  { field:"epic", target:10, rp:200, name:"จับปลามหากาพย์ขึ้นไป 10 ตัว" },
  { field:"landed", target:250, rp:250, name:"จับปลาสำเร็จ 250 ตัว" },
  { field:"landed", target:500, rp:350, name:"จับปลาสำเร็จ 500 ตัว" }
];
export const missionCount = (season, mission) => mission.field === "species" ? season.species.length : season[mission.field];
// Only these counters are shared with other players. The species list is
// capped at five for a mission, so it cannot represent lifetime discoveries.
export function publicSeasonStats(season) {
  const { landed } = season;
  const completed = missions.filter(m => missionCount(season,m) >= m.target).length;
  return { landed, completed };
}
export const tiers = [
  ["Bronze",0,5000,25], ["Silver",300,10000,50], ["Gold",800,25000,100],
  ["Platinum",1500,50000,200], ["Diamond",2500,100000,350,"rare"],
  ["Master",3500,200000,500,"epic"], ["Grandmaster",5000,350000,750,"legendary"]
].map(([name,min,gold,bait,skin]) => ({ name,min,gold,bait,skin,tickets:0 }));
// Poseidon requires 6,000 RP and a Top-100 finish.
export const POSEIDON_MIN_RP = 6000;
export const rankNames = [...tiers.map(t => t.name), "Poseidon"];
export const rankStarCount = name => name === "Master" || name === "Grandmaster" ? 5 : 3;
export function rankStarMilestones(name) {
  const index = rankNames.indexOf(name);
  if (index < 0) return [];
  // Poseidon uses the same place brackets as season payouts.
  if (name === "Poseidon") return [];
  const start = tiers[index].min;
  const finish = tiers[index+1]?.min ?? POSEIDON_MIN_RP;
  const count = rankStarCount(name);
  return Array.from({length:count},(_,i) => Math.ceil(start + (finish-start)*i/count));
}
export function rankStage(rp,place=0) {
  const name = rewardFor(rp,place).name;
  const milestones = rankStarMilestones(name);
  if (name === "Poseidon") {
    const index = podium.findIndex(p => place <= p.maxPlace);
    const stars = podium.length - index;
    return { name, stars, maxStars:3, nextRP:null,
      nextPlace:podium[index-1]?.maxPlace ?? null, milestones:[] };
  }
  const stars = Math.max(1,milestones.filter(point => rp >= point).length);
  return { name, stars, maxStars:milestones.length,
    nextRP:milestones[stars] ?? (name === "Grandmaster" ? POSEIDON_MIN_RP : tiers[rankNames.indexOf(name)+1]?.min),
    nextPlace:null, milestones };
}
export const podium = [
  { name:"Poseidon", maxPlace:5, label:"1–5", gold:1000000, bait:2000, skin:"cosmic", tickets:3 },
  { name:"Poseidon", maxPlace:20, label:"6–20", gold:750000, bait:1500, skin:"secret", tickets:2 },
  { name:"Poseidon", maxPlace:100, label:"21–100", gold:500000, bait:1000, skin:"mythical", tickets:1 }
];
// Historic receipts keep their original payout even when progression thresholds
// change in a later game version.
export function historyReward(entry) {
  if (entry.rank === "Poseidon" && entry.place > 0 && entry.place <= 100)
    return podium.find(p => entry.place <= p.maxPlace);
  return tiers.find(t => t.name === entry.rank) || rewardFor(entry.rp,entry.place);
}
export function rewardFor(rp, place) {
  if (rp >= POSEIDON_MIN_RP && place > 0 && place <= 100) return podium.find(p => place <= p.maxPlace);
  return tiers.filter(t => rp >= t.min).at(-1);
}
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const validSeasonId = id => Number.isSafeInteger(id) && Number.isFinite(new Date(seasonStart(id)).getTime());
// Old guest saves have none of these fields. Partial/invalid local records
// must not turn a missing ticket balance into NaN and allow a free entry.
export function readRankWallet(raw) {
  const seen = new Set();
  const history = (Array.isArray(raw?.history) ? raw.history : []).filter(entry => {
    if (!entry || !validSeasonId(entry.id) || seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  }).map(entry => {
    const rp = count(entry.rp), place = count(entry.place);
    return { id:entry.id, rp, place, rank:rankNames.includes(entry.rank) ? entry.rank : rewardFor(rp,place).name };
  });
  return { tickets:count(raw?.tickets), shards:count(raw?.shards), pearl:raw?.pearl === true, history };
}
export function readSeason(raw) {
  if (!raw || !validSeasonId(raw.id)) return null;
  const landed = count(raw.landed), rare = Math.min(landed,count(raw.rare));
  return {
    id:raw.id, rp:count(raw.rp), landed, rare, epic:Math.min(rare,count(raw.epic)),
    species:[...new Set((Array.isArray(raw.species) ? raw.species : []).filter(name => typeof name === "string" && name))].slice(0,5),
    reachedAt:Number.isFinite(raw.reachedAt) ? raw.reachedAt : seasonEnd(raw.id)-1
  };
}
export function newSeason(id) {
  return { id, rp:0, landed:0, rare:0, epic:0, species:[], reachedAt:0 };
}
// A static/offline installation can show the local player alone. Only the
// shared board supplies opponents, the top-100 cutoff and an online place.
export function standing(season, live = null) {
  const board = live?.board ?? (season.landed ? [{ self:true,name:"คุณ",rp:season.rp }] : []);
  const place = live?.place ?? (season.landed ? 1 : 0);
  const reward = rewardFor(season.rp,place);
  const cutoff = live?.cutoff || 0;
  const stage = rankStage(season.rp,place);
  const nextRank = tiers.find(t => t.min > season.rp)?.name || "Poseidon";
  let next = stage.stars < stage.maxStars ? reward.name + " " + (stage.stars + 1) + " ดาว" : nextRank;
  let needed = stage.nextRP === null ? 0 : Math.max(0,stage.nextRP-season.rp);
  if (reward.name === "Poseidon") {
    next = stage.nextPlace ? "Top " + stage.nextPlace + " เพื่อ " + (stage.stars+1) + " ดาวรุ้ง" : "สูงสุด 3 ดาวรุ้ง";
    needed = 0;
  } else if (reward.name === "Grandmaster" && stage.stars === 5) {
    next = "Poseidon Top 100";
    needed = Math.max(0,Math.max(POSEIDON_MIN_RP,cutoff+1)-season.rp);
  }
  return { board, place, reward, cutoff, needed, next, stage };
}
export function settleSeason(state, now) {
  const id = seasonId(now);
  state.rankWallet ||= readRankWallet();
  const season = state.season;
  if (!season) { state.season = newSeason(id); return; }
  if (season.id >= id) return;
  // Once connected, only a final server placement can settle a season.
  if (!state.onlineRank && season.landed) paySeason(state,season,1);
  state.season = newSeason(id);
}
export function paySeason(state, season, place) {
  if (!place || !season.landed || state.rankWallet.history.some(entry => entry.id === season.id)) return;
  const reward = rewardFor(season.rp,place);
  const wallet = state.rankWallet;
  wallet.history.push({ id:season.id, rp:season.rp, place, rank:reward.name });
  wallet.history.sort((a,b) => b.id - a.id);
  wallet.tickets += reward.tickets;
  state.money += reward.gold;
  state.tackle.bait += reward.bait;
  if (reward.skin) {
    const key = season.id + "/" + reward.skin;
    if (state.tackle.skins.some(s => s.key === key)) wallet.shards++;
    else state.tackle.skins.push({ key, tier:reward.skin, season:season.id, rodId:skinRod[reward.skin] });
  }
}
export function creditCatch(season, fish, now, place = 1) {
  const previous = rankStage(season.rp,place);
  const before = missions.map(m => missionCount(season,m));
  season.landed++;
  if (fish.rarity !== "common") season.rare++;
  if (!["common","rare"].includes(fish.rarity)) season.epic++;
  if (season.species.length < 5 && !season.species.includes(fish.name)) season.species.push(fish.name);
  const bonus = missions.reduce((sum,m,i) => sum + (before[i] < m.target && missionCount(season,m) >= m.target ? m.rp : 0), 0);
  const direct = fishRP[fish.rarity] + (statusRP[fish.status] || 0);
  season.rp += direct + bonus;
  season.reachedAt = now;
  return { direct, bonus, promoted:promotionLabel(previous,rankStage(season.rp,place)) };
}

export function promotionLabel(before,after) {
  if (after.name === before.name && after.stars <= before.stars) return null;
  return after.name + " " + after.stars + (after.name === "Poseidon" ? " ดาวรุ้งติดปีก" : " ดาวทอง");
}
