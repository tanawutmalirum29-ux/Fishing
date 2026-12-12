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
  if (item.expeditionGoal) return state.bag.claimed.includes(item.expeditionGoal);
  if (item.rank) return state.rankWallet.history.some(h => rankPortraits(h.rank).includes(item));
  return !item.earned || item.earned(state);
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
  return { name:cleanPlayerName(raw?.name), avatar:canWearPortrait(state, item) ? item.id : "angler" };
}
