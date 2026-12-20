import { fishPortrait } from "./portraits.js";
import { deadPricePercent, fishHP, fishStatuses } from "./fish-rules.js";
import { hasCaught, isNewCatch } from "./journal.js";
import { rarities, rarityKeys } from "./locations.js";

export const icon = name => `<i class="icon i-${name}" aria-hidden="true"></i>`;
export const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatter = new Intl.NumberFormat("th-TH", {maximumFractionDigits: 2});
export const num = value => formatter.format(Number(value) || 0);
export const coin = '<img src="./assets/ui/coin.png" class="coin" alt="">';

// Reuse the original WebP alpha for the status finish. The silhouette of an
// undiscovered species must never expose its colour or its status effects.
export function fishArt(fish, eager = false, museum = null) {
  const portrait = fishPortrait(fish);
  if (!portrait) return "";
  const hidden = museum && !hasCaught(museum,fish.name);
  const asset = `assets/fish/${portrait}.webp`;
  const image = `<img class="fish-art${hidden ? " silhouette" : ""}" src="./${asset}" alt="${hidden ? "ยังไม่เคยจับ" : ""}" decoding="async"${eager ? "" : ' loading="lazy"'}>`;
  const kind = fishStatuses.findIndex(([label]) => label === fish.status);
  if (hidden || kind <= 0) return image;
  // A relative URL in a CSS variable resolves against the consuming stylesheet.
  const mask = new URL("../" + asset,import.meta.url).href;
  return `<span class="fish-effect" data-finish="${fishStatuses[kind][0]}" style="--portrait:url('${mask}')">
    ${image}<i aria-hidden="true"></i></span>`;
}
// The same 12-pixel emblems and ribbon are used everywhere, including filters.
// Each sprite has a tier-colored silhouette and a small enamel highlight.
const crests = {
  common: ["M1 5H3V3H6V2H11V7H10V9H8V10H3V11H1V9H2V8H1Z", "M3 7H4V6H5V5H7V4H9V5H7V6H6V7H5V8H3Z"],
  rare: ["M0 9H2V7H3V5H4V3H6V2H10V3H11V6H9V5H7V8H8V9H12V10H10V11H4V10H0Z", "M2 9H3V7H4V5H5V4H8V5H6V6H5V8H4V9Z"],
  epic: ["M0 4H1V3H2V2H10V3H11V4H12V6H11V7H10V8H9V9H8V10H7V11H5V10H4V9H3V8H2V7H1V6H0Z", "M2 5H3V3H5V5H10V6H7V9H5V6H2Z"],
  legendary: ["M0 3H2V4H3V5H4V3H5V1H7V3H8V5H9V4H10V3H12V6H11V9H1V6H0Z M1 10H11V11H1Z", "M5 4H7V7H5Z M2 6H3V7H2Z M9 6H10V7H9Z"],
  mythical: ["M0 4H2V5H3V6H4V3H5V1H7V3H8V6H9V5H10V4H12V8H11V9H10V10H8V11H4V10H2V9H1V8H0Z", "M3 7H5V5H7V7H9V8H8V9H7V10H5V9H4V8H3Z"],
  secret: ["M1 4H2V3H3V2H5V1H7V2H6V4H5V7H6V8H7V9H10V8H12V9H11V10H10V11H4V10H2V9H1Z", "M9 1H10V3H12V4H10V6H9V4H7V3H9Z"],
  cosmic: ["M5 0H7V3H8V4H9V5H12V7H9V8H8V9H7V12H5V9H4V8H3V7H0V5H3V4H4V3H5Z M1 1H3V3H1Z M9 9H11V11H9Z", "M5 3H7V5H9V7H7V9H5V7H3V5H5Z M9 1H11V3H9Z M1 9H3V11H1Z"]
};
export function rarityLabel(rarity = "common", label = "") {
  const key = Object.hasOwn(rarities, rarity) ? rarity : "common";
  const [shape, shine] = crests[key];
  const crest = `<svg viewBox="0 0 12 12" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="${shape}"/><path fill="#fff5cb" d="${shine}"/></svg>`;
  const text = label ? `<span><span class="rarity-prefix">${esc(label)} · </span>${rarities[key]}</span>` : rarities[key];
  return `<span class="rarity ${key}">${crest}${text}</span>`;
}
// Each row of the atlas corresponds to a fish status, independently of rarity.
// A physical catch from a legacy save may have no status.
export function statusBanner(status) {
  const row = Math.max(0,fishStatuses.findIndex(([label]) => label === status));
  const name = fishStatuses[row][0];
  return `<span class="status-banner" data-status="${name}" style="--stripe:${row*20}%" title="สถานะ${name}">${name}</span>`;
}

export const newRibbon = '<b class="catch-badge new-ribbon">NEW</b>';

export function catchSummary({fish, first, discoveryGold, record, autoSale}) {
  const art = fishArt(fish,true);
  const hp = fishHP(fish);
  const condition = hp ? `ปลาเป็น · ${hp} HP` : `ปลาตาย · ราคา ${deadPricePercent}%`;
  const award = first ? `<span class="discovery-banner">${newRibbon} <span>รางวัลจับครั้งแรก</span>
    <b class="discovery-gold">${coin} +${num(discoveryGold)} G</b></span>` : "";
  const mark = record ? '<b class="catch-badge">สถิติใหม่</b>' : icon("check-circle");
  return `${art || award ? `<div class="landed-art">${art}${award}</div>` : ""}<div>
    <span class="catch-label">${mark} ${autoSale > 0 ? "ขายอัตโนมัติ" : "จับได้แล้ว"} · ${condition}</span>
    <strong>${esc(fish.name)}</strong><span>${rarityLabel(fish.rarity)} · ${num(fish.weight)} กก. ${statusBanner(fish.status)}</span></div>`;
}

export function card(fish, state, {detail = "", action = "", eager = false, overlay = ""} = {}) {
  const rarity = Object.hasOwn(rarities, fish.rarity) ? fish.rarity : "common";
  const art = fishArt(fish, eager, fish.weight == null ? state.museum : null);
  const life = fish.weight != null ? (fishHP(fish) ? "ปลาเป็น" : "ปลาตาย") : "";
  const fresh = isNewCatch(state,fish);
  const label = fresh ? "จับครั้งแรก" : !life && !hasCaught(state.museum,fish.name) ? "ยังไม่เคยจับ" : "";
  return `<article class="fish-card ${rarity}${art ? "" : " no-portrait"}">
    <button class="specimen" data-species="${esc(fish.name)}" ${fish.id ? `data-id="${esc(fish.id)}"` : ""} aria-label="ดูข้อมูล ${esc(fish.name)}${life ? " · " + life : ""}${label ? " · " + label : ""}">
      ${art ? `<span class="art-pad">${art}${overlay}${fresh ? newRibbon : ""}</span>` : ""}
      <span class="caption"><strong>${esc(fish.name)}</strong>${rarityLabel(rarity)}
        ${life ? `<small class="fish-life" data-dead="${!fishHP(fish)}">${life}</small>` : ""}</span>
    </button>${detail}${action}</article>`;
}

export function rarityOptions() {
  return '<option value="all">ทุกระดับ</option>' + rarityKeys.map(key => `<option data-rarity="${key}" value="${key}">${rarities[key]}</option>`).join("");
}
