import { fishPortrait } from "./portraits.js";
import { fishHP } from "./fish-rules.js";
import { rarities, rarityKeys } from "./locations.js";

export const icon = name => `<i class="icon i-${name}" aria-hidden="true"></i>`;
export const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatter = new Intl.NumberFormat("th-TH", {maximumFractionDigits: 2});
export const num = value => formatter.format(Number(value) || 0);
export const coin = '<img src="./assets/ui/coin.png" class="coin" alt="">';

export function fishArt(fish, eager = false) {
  const portrait = fishPortrait(fish);
  if (!portrait) return "";
  const tones = { "ทอง": "sepia(.65) saturate(1.8)", "มรกต": "hue-rotate(65deg) saturate(1.25)",
    "เพชร": "saturate(.55) brightness(1.16)", "คริสตัล": "hue-rotate(45deg) saturate(1.4)",
    "สายรุ้ง": "hue-rotate(100deg) saturate(1.65)" };
  const tint = tones[fish.status] || "saturate(1)";
  return `<img class="fish-art" src="./assets/fish/${portrait}.webp" alt="" decoding="async"${eager ? "" : ' loading="lazy"'} style="--tint:${tint}">`;
}
export function rarityLabel(rarity = "common", label = "") {
  const key = Object.hasOwn(rarities, rarity) ? rarity : "common";
  return `<span class="rarity ${key}"><i></i>${label ? esc(label) + " · " : ""}${rarities[key]}</span>`;
}
export function card(fish, detail = "", action = "", eager = false) {
  const rarity = Object.hasOwn(rarities, fish.rarity) ? fish.rarity : "common";
  const art = fishArt(fish, eager);
  const life = fish.weight != null ? (fishHP(fish) ? "ปลาเป็น" : "ปลาตาย") : "";
  return `<article class="fish-card ${rarity}${art ? "" : " no-portrait"}">
    <button class="specimen" data-species="${esc(fish.name)}" ${fish.id ? `data-id="${esc(fish.id)}"` : ""} aria-label="ดูข้อมูล ${esc(fish.name)}${life ? " · " + life : ""}">
      ${art ? `<span class="art-pad">${art}</span>` : ""}
      <span class="caption"><strong>${esc(fish.name)}</strong>${rarityLabel(rarity)}
        ${life ? `<small class="fish-life" data-dead="${!fishHP(fish)}">${life}</small>` : ""}</span>
    </button>${detail}${action}</article>`;
}

export function rarityOptions() {
  return '<option value="all">ทุกระดับ</option>' + rarityKeys.map(key => `<option value="${key}">${rarities[key]}</option>`).join("");
}
