import { rarities, rarityKeys } from "./locationตกปลา.js";

export const icon = name => `<i class="icon i-${name}" aria-hidden="true"></i>`;
export const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatter = new Intl.NumberFormat("th-TH", {maximumFractionDigits: 2});
export const num = value => formatter.format(Number(value) || 0);
export const coin = '<img src="./assets/ui/coin.png" class="coin" alt="">';

const shapes = [
  [/กระเบน/, "ray"], [/ปักเป้า/, "puffer"], [/ปลาหมึก|หมึกกล้วย|หมึกยักษ์|หนวด/, "squid"],
  [/ฉลาม|เมกาโลดอน/, "shark"], [/ดาวทะเล|ปลาดาว/, "star"], [/ปลาไหล|พญานาค|นาคราช|อสรพิษ/, "eel"],
  [/ปลาดุก|ปลาบึก|ปลากด|หนวดแมว/, "catfish"], [/ช่อน|สาก|ปากจระเข้|กราย|ดาบ/, "pike"],
  [/เทวดา|ผีเสื้อ|ครีบยาว/, "angel"], [/ปลาสิงโต|แมงป่อง|หนาม/, "lionfish"],
  [/ตกเบ็ด|แองเกลอร์|โคมไฟ/, "angler"], [/คริสตัล|อัญมณี|ผลึก|เพชร/, "crystal"],
  [/มังกร|กิเลน|หงส์|เทพธิดา/, "dragon"], [/ปลาทู|ทูน่า|โอทะเล|อินทรี|กระโทง/, "tuna"],
  [/ตะเพียน|ปลาทอง|กระแห|กระโห้|ปลาคาร์พ|ปลาก้อย/, "carp"],
  [/กระดี่|ปลานิล|ปลาหมอ|ปลาสลิด/, "gourami"]
];
const byRank = [
  ["gourami","carp","pike","catfish","tuna"], ["carp","angel","tuna","pike","lionfish"],
  ["lionfish","puffer","dragon","angel","crystal"], ["dragon","crystal","ray","shark"],
  ["dragon","ray","angler","crystal"], ["angler","dragon","eel","crystal"], ["crystal","dragon","angler"]
];
function hashName(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}
export function fishArt(fish, eager = false) {
  const hash = hashName(fish.name);
  const family = byRank[rarityKeys.indexOf(fish.rarity)] || byRank[0];
  const shape = shapes.find(([pattern]) => pattern.test(fish.name))?.[1] || family[hash % family.length];
  const tones = { "ทอง": "sepia(.65) saturate(1.8)", "มรกต": "hue-rotate(65deg) saturate(1.25)",
    "เพชร": "saturate(.55) brightness(1.16)", "คริสตัล": "hue-rotate(45deg) saturate(1.4)",
    "สายรุ้ง": "hue-rotate(100deg) saturate(1.65)" };
  const tint = tones[fish.status] || `hue-rotate(${(hash % 43) - 21}deg)`;
  return `<img class="fish-art" src="./assets/fish/${shape}.webp" alt="" decoding="async"${eager ? "" : ' loading="lazy"'} style="--tint:${tint}">`;
}
export function rarityLabel(rarity = "common") {
  const key = Object.hasOwn(rarities, rarity) ? rarity : "common";
  return `<span class="rarity ${key}"><i></i>${rarities[key]}</span>`;
}
export function card(fish, detail = "", action = "", eager = false) {
  const rarity = Object.hasOwn(rarities, fish.rarity) ? fish.rarity : "common";
  return `<article class="fish-card ${rarity}">
    <button class="specimen" data-species="${esc(fish.name)}" ${fish.id ? `data-id="${esc(fish.id)}"` : ""} aria-label="ดูข้อมูล ${esc(fish.name)}">
      <span class="art-pad">${fishArt(fish, eager)}</span>
      <span class="caption"><strong>${esc(fish.name)}</strong>${rarityLabel(rarity)}</span>
    </button>${detail}${action}</article>`;
}

export function filterButtons(selected) {
  return ["all", ...rarityKeys].map(key => `<button class="filter ${key === selected ? "active" : ""}" data-filter="${key}" aria-pressed="${key === selected}">${key === "all" ? "ทั้งหมด" : rarities[key]}</button>`).join("");
}
