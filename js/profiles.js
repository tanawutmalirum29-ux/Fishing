import { rods, skinRod } from "./equipment.js";
import { savedMultiplier } from "./fish-rules.js";
import { speciesByName } from "./locations.js";
import { rankNames } from "./rank-season.js";

// Unlocks follow existing permanent achievements, including older season receipts.
export const portraits = [
  { id:"angler", name:"นักตกปลา" },
  { id:"cat", name:"แมวกะลาสี" },
  { id:"penguin", name:"เพนกวินขั้วโลก" },
  { id:"diver", name:"นักดำน้ำ" },
  { id:"octopus", name:"หมึกมงกุฎ", requirement:"ทำภารกิจที่ท่าตกปลาสำเร็จ 1 ครั้ง",
    earned:s => s.completedDockQuests > 0 },
  { id:"turtle", name:"เต่าใบไม้", requirement:"รับรางวัลแรกจากภารกิจหกสายน้ำในกระเป๋า",
    expeditionGoal:1 },
  { id:"otter", name:"นากนักสำรวจ", requirement:"สะสมปลาในพิพิธภัณฑ์ครบ 10 ชนิด",
    earned:s => Object.keys(s.museum).length >= 10 },
  { id:"captain", name:"กัปตันเคราขาว", rank:"Bronze", requirement:"รับรางวัลปิดฤดูกาลครั้งแรก" },
  { id:"koi", name:"ราชาปลาคาร์ป", rank:"Gold", requirement:"จบฤดูกาลในแรงค์ Gold ขึ้นไป" },
  { id:"tide", name:"จ้าวสมุทร", rank:"Poseidon", requirement:"จบฤดูกาลในแรงค์ Poseidon" }
];
export const portraitSrc = id => id === "angler" ? "./assets/ui/angler.png" : `./assets/profiles/${id}.svg`;
export const rankPortraits = rank => portraits.filter(item =>
  item.rank && rankNames.indexOf(rank) >= rankNames.indexOf(item.rank));

export function canWearPortrait(state, item) {
  if (!item) return false;
  if (Array.isArray(state.adminGift?.portraits) && state.adminGift.portraits.includes(item.id)) return true;
  if (item.expeditionGoal) return state.bag.claimed.includes(item.expeditionGoal);
  if (item.rank) return state.rankWallet.history.some(h => rankPortraits(h.rank).includes(item));
  return !item.earned || item.earned(state);
}

// A prior gift receipt is a permanent entitlement, independent of /api/gift.
// Museum progress is also retroactive and survives selling the fish.
export const frames = [
  { id:"common", name:"ใบไผ่ริมน้ำ", goal:0 },
  { id:"rare", name:"คลื่นแก้ว", goal:5 },
  { id:"epic", name:"ผลึกอเมทิสต์", goal:15 },
  { id:"legendary", name:"ราชันสุริยา", goal:40 },
  { id:"mythical", name:"ปีกเพลิง", goal:100 },
  { id:"secret", name:"เงาจันทรา", goal:200 },
  { id:"cosmic", name:"ดาราสมุทร", goal:400 }
];
export const publicFrame = id => frames.find(f => f.id === id)?.id || "";
export function canWearFrame(state,id) {
  if (id === "") return true;
  const frame = frames.find(f => f.id === id);
  return !!frame && (state.adminGift?.received === true || Object.keys(state.museum).length >= frame.goal);
}

export const nameLimit = 20;
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("th") : null;
export function cleanPlayerName(input) {
  if (typeof input !== "string" || input.length > 128) return "";
  const name = input.normalize("NFC").replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]/gu, "")
    .trim().replace(/\s+/gu, " ");
  if (!/[^\p{Cf}\p{M}\s]/u.test(name)) return "";
  const length = Array.from(segmenter ? segmenter.segment(name) : name).length;
  return length <= nameLimit ? name : "";
}

export function readPlayerProfile(raw, state) {
  const item = portraits.find(p => p.id === raw?.avatar);
  const profile = { name:cleanPlayerName(raw?.name), avatar:canWearPortrait(state, item) ? item.id : "angler" };
  if (raw?.frame && canWearFrame(state,raw.frame)) profile.frame = raw.frame;
  return profile;
}

// This is display data from the local profile. Never use it for battle or RP.
// Keep inventory IDs, receipts, cast snapshots and other save fields private.
export function publicCatch(fish) {
  const species = speciesByName.get(fish?.name);
  if (!species || !Number.isFinite(fish.weight) || fish.weight <= 0) return null;
  const status = fish.status || "ธรรมดา";
  const factor = savedMultiplier({status,weightVersion:fish.weightVersion});
  if (!factor || fish.weight > species.maxWeight * factor + .005) return null;
  return { name:species.name, weight:Number(fish.weight.toFixed(2)), status };
}

export function publicGear(id,skin) {
  const rod = rods.find(r => r.id === id);
  if (!rod) return null;
  const matches = typeof skin?.tier === "string" && skinRod[skin.tier] === rod.id && Number.isSafeInteger(skin.season);
  return { rod:rod.id, skin:matches ? {tier:skin.tier,season:skin.season} : null };
}
