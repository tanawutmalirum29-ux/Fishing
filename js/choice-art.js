// Images and captions for the shared picker. Opening a preview never changes a loadout.
import { esc, fishArt, icon, num, rarityLabel } from "./art.js";
import { catalog, equipped, gearImage, gearSlots, skinArt, skinHue } from "./equipment.js";
import { sceneUrl, speciesByName, waterById } from "./locations.js";
import { fishPortrait } from "./portraits.js";
import { game } from "./save.js";

const symbols = {
  sort: { rarity:"stars", weight:"rulers", name:"card-list" },
  settingMotion: { system:"sliders", high:"stars", medium:"water", low:"moon-stars" },
  fitBuff: { live:"clock", 1:"lightning-charge", 2:"lightning-charge", 3:"lightning-charge" }
};

export function choicePreview(select, value) {
  const kind = select.id === "skinRod" ? "rod" : select.dataset.fit;
  if (kind) {
    const item = catalog[kind].find(entry => entry.id === value);
    const owned = game.tackle[gearSlots[kind]].includes(value);
    const skin = kind === "rod" && equipped({ ...game.tackle, rod:value }).rod.skin;
    const src = skin ? skinArt(skin) : gearImage(kind, value);
    const hue = skin ? `style="filter:hue-rotate(${skinHue(skin.season)}deg)"` : "";
    const status = owned ? (game.tackle[kind] === value ? "สวมอยู่" : "มีแล้ว") : num(item.price) + " G";
    return `<span class="choice-art choice-${kind}"><img src="${esc(src)}" alt="" ${hue}>${kind === "rod" ? rarityLabel(item.rarity) : ""}</span>
      <small class="${owned ? "owned" : "price"}">${kind === "mod" ? `<span>${esc(item.effect)}</span>` : ""}${status}</small>`;
  }
  if (select.id === "fitWater") {
    return `<span class="choice-art location"><img src="${esc(sceneUrl(value))}" alt=""></span>
      <small>${esc(waterById(value).habitat)}</small>`;
  }
  if (select.id === "rarityFilter" || select.id === "guideRarity") {
    const fish = [...speciesByName.values()].find(f => f.rarity === value && fishPortrait(f));
    if (fish) return `<span class="choice-art ${esc(value)}">${fishArt(fish, true, game.museum)}</span>`;
  }
  const symbol = symbols[select.id]?.[value] || "collection";
  const count = select.id === "fitBuff" && value !== "live" ? Number(value) : 1;
  return `<span class="choice-art symbol">${icon(symbol).repeat(count)}</span>`;
}
