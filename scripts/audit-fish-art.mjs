import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fishData } from "../js/fish-data.js";
import { fishPortrait } from "../js/portraits.js";
import { fishArt } from "../js/art.js";
import { locationList } from "../js/locations.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const imageDir = join(root, "assets/fish");
const reportPath = join(root, "docs/fish-art-coverage.csv");
const catalogIds = Object.keys(fishData).sort();
const locationIds = locationList.map(place => place.id).sort();
assert.deepEqual(catalogIds, locationIds, "Every fishing location needs one catalog");

const usedArtwork = new Map();
const records = [];
const statistics = [];
const csvCell = value => '"' + String(value ?? "").replaceAll('"', '""') + '"';
for (const location of locationList) {
  let complete = 0;
  for (const fish of fishData[location.id]) {
    assert.ok(fish.name && fish.rarity, location.id + ": fish is missing its name or rarity");
    const item = { ...fish, location: location.id };
    const slug = fishPortrait(item);
    const renderedArt = fishArt(item);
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
  statistics.push({ id: location.id, location: location.name, total: fishData[location.id].length, complete });
}

const actualAssets = (await readdir(imageDir)).filter(name => name.endsWith(".webp")).sort();
assert.deepEqual(actualAssets, [...usedArtwork.keys()].map(slug => slug + ".webp").sort(),
  "Every WebP asset must belong to exactly one registered fish");
const seenDigests = new Map();
for (const slug of usedArtwork.keys()) {
  const data = await readFile(join(imageDir, slug + ".webp"));
  assert.ok(data.byteLength > 100, slug + " is unexpectedly empty");
  assert.equal(data.toString("ascii", 0, 4), "RIFF", slug + " is not RIFF");
  assert.equal(data.toString("ascii", 8, 12), "WEBP", slug + " is not WebP");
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
