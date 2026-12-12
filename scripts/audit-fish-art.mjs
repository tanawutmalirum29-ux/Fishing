import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fishData, catalogLimits, expeditionFish } from "../js/fish-data.js";
import { retiredFish } from "../js/retired-fish.js";
import { fishPortrait } from "../js/portraits.js";
import { fishArt } from "../js/art.js";
import { fishAt, locationList } from "../js/locations.js";
import { riftWater, riftSpecies } from "../js/rift.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const imageDir = join(root, "assets/fish");
const reportPath = join(root, "docs/fish-art-coverage.csv");
const catalogIds = Object.keys(fishData).sort();
const locationIds = locationList.map(place => place.id).sort();
assert.deepEqual(catalogIds, locationIds, "Every fishing location needs one catalog");

const activeNames = new Set();
const retiredNames = new Set(retiredFish.map(f => f.name));
const usedArtwork = new Map();
const records = [];
const statistics = [];
const csvCell = value => '"' + String(value ?? "").replaceAll('"', '""') + '"';
for (const location of [...locationList, riftWater]) {
  let complete = 0;
  const fishList = fishAt(location.id);
  const limits = location.id === riftWater.id
    ? { common:0, rare:0, epic:2, legendary:1, mythical:1, secret:1, cosmic:1 } : { ...catalogLimits };
  const target = expeditionFish.find(f => f.location === location.id);
  if (target) limits[target.rarity]++;
  assert.equal(fishList.length, location.id === riftWater.id ? 6 : target ? 46 : 45, location.id + ": unexpected fish count");
  for (const [rarity, count] of Object.entries(limits)) {
    assert.equal(fishList.filter(f => f.rarity === rarity).length, count, location.id + "/" + rarity);
  }
  for (const fish of fishList) {
    assert.ok(!activeNames.has(fish.name) && !retiredNames.has(fish.name), "Duplicate or retired active fish: " + fish.name);
    activeNames.add(fish.name);
    assert.ok(fish.minWeight > 0 && fish.maxWeight >= fish.minWeight, "Invalid weights: " + fish.name);
    assert.ok(fish.name && fish.rarity, location.id + ": fish is missing its name or rarity");
    const item = { ...fish, location: location.id };
    const slug = fishPortrait(item);
    const renderedArt = fishArt(item);
    if (location.id === riftWater.id) assert.equal(slug, fish.portrait, fish.name + " must use its own registered rift artwork");
    if (["river", "sea", "deepsea", "skyrealm", "lava", "candyland", "ancientsea", "bonerealm", "toxicmarsh", "frostlake", "mooncrater", "clocktower", "dreamgrove"].includes(location.id)) {
      assert.match(slug ?? "", new RegExp("^" + location.id + "-" + fish.questIndex + "-[0-9a-f]{12}$"),
        fish.name + " must use its versioned " + location.id + " artwork");
    }
    if (slug) {
      assert.match(slug, /^[a-z0-9-]+$/, fish.name + " has an invalid art filename");
      assert.equal(renderedArt.includes('src="./assets/fish/' + slug + '.webp"'), true,
        fish.name + " has an unexpected portrait in the game UI");
      const owner = usedArtwork.get(slug);
      assert.ok(!owner || owner === fish.name,
        "Artwork " + slug + " is reused for " + owner + " and " + fish.name);
      usedArtwork.set(slug, fish.name);
      complete++;
    } else {
      assert.equal(renderedArt, "", fish.name + " must not borrow artwork from another fish");
    }
    records.push([location.id, location.name, fish.name, fish.rarity,
      slug ? "assets/fish/" + slug + ".webp" : "",
      slug ? "illustrated" : "needs_art"]);
  }
  statistics.push({ id: location.id, location: location.name, total: fishList.length, complete });
}

assert.equal(riftSpecies.length, 6, "Expected six ticket-only species");
assert.equal(activeNames.size, 597, "Expected 591 regular and 6 ticket-only species");
assert.equal(retiredNames.size, retiredFish.length, "Duplicate retired fish");
const actualAssets = (await readdir(imageDir)).filter(name => name.endsWith(".webp")).sort();
assert.deepEqual(actualAssets, [...usedArtwork.keys()].map(slug => slug + ".webp").sort(),
  "Every WebP asset must belong to exactly one registered fish");
const seenDigests = new Map();
for (const slug of usedArtwork.keys()) {
  const data = await readFile(join(imageDir, slug + ".webp"));
  assert.ok(data.byteLength > 100, slug + " is unexpectedly empty");
  assert.equal(data.toString("ascii", 0, 4), "RIFF", slug + " is not RIFF");
  assert.equal(data.toString("ascii", 8, 12), "WEBP", slug + " is not WebP");
  const version = slug.match(/^(?:river|sea|deepsea|skyrealm|lava|candyland|ancientsea|bonerealm|toxicmarsh|frostlake|mooncrater|clocktower|dreamgrove)-\d+-([0-9a-f]{12})$/);
  if (version) {
    const gitBlob = createHash("sha1").update("blob " + data.length + "\0").update(data).digest("hex");
    assert.equal(gitBlob.slice(0, 12), version[1], slug + " must get a new URL whenever its bytes change");
  }
  if (/^(?:deepsea|skyrealm|lava|candyland|ancientsea|bonerealm|toxicmarsh|frostlake|mooncrater|clocktower|dreamgrove|rift)-/.test(slug)) {
    assert.equal(data.toString("ascii", 12, 16), "VP8X", slug + " must use extended WebP");
    assert.ok(data[20] & 0x10, slug + " must contain an alpha channel");
    assert.equal(data.readUIntLE(24, 3) + 1, 320, slug + " portrait width");
    assert.equal(data.readUIntLE(27, 3) + 1, 256, slug + " portrait height");
  }
  const fingerprint = createHash("sha256").update(data).digest("hex");
  assert.ok(!seenDigests.has(fingerprint),
    "Duplicate image contents: " + seenDigests.get(fingerprint) + " and " + slug);
  seenDigests.set(fingerprint, slug);
}
const csv = "location_id,location_name,species_name,rarity,portrait_file,art_status\n" +
  records.map(row => row.map(csvCell).join(",")).join("\n") + "\n";
if (process.argv.includes("--write-report")) {
  await writeFile(reportPath, csv, "utf8");
}
if (process.argv.includes("--check-report")) {
  assert.equal(await readFile(reportPath, "utf8"), csv,
    "Fish coverage report is outdated; run node scripts/audit-fish-art.mjs --write-report");
}
for (const location of statistics) {
  console.log(location.id + ": " + location.complete + "/" + location.total + " illustrated");
}
console.log("TOTAL: " + usedArtwork.size + "/" + records.length +
  " distinct fish illustrated; " + (records.length - usedArtwork.size) +
  " still need original drawings. No file reuse is allowed.");
