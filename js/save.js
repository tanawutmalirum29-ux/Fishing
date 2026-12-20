import { hydrate, unpackLocal, writeLocal, readBackup } from "./vault.js";
import { findChest, payAlbum, readVoyage, rememberFinish } from "./expeditions.js";
import { readIsland } from "./island.js";
import { companionIds, companionRoll } from "./waters.js";
import { readJournal, collectionAt, hasCaught } from "./journal.js";
import { cleanPlayerName, portraits, canWearPortrait, canWearFrame, readPlayerProfile } from "./profiles.js";
import { settleSeason, creditCatch, readRankWallet, readSeason } from "./rank-season.js";
import { RIFT_COST, RIFT_DURATION, RIFT_ATTEMPTS, riftOpen, riftWater } from "./rift.js";
import { catchXP, firstCatchGold, perfectXPPercent, priceOf } from "./economy.js";
import { activeBoosts, boostBonus, POTION_MS, discoveries, expeditionRewards, potions, readBag } from "./items.js";
import { fishHP, fishStatuses, savedMultiplier, rodForCatch } from "./fish-rules.js";
import { catalog, gearSlots, skinRod, equipped, loadoutQuote, readTackle, settleBait, canClaimBait, castBaitCost, RETRY_BAIT } from "./equipment.js";
import { rarityKeys, speciesByName, activeBuff, fishingPool, drawFish, BUFF_ROUND_MS } from "./locations.js";

export { priceOf };

export function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
}
// One live cast per document. Reload abandons the old cast, as before;
// another tab cannot redeem or retry this document's catch.
const castSession = makeId();
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const valueOf = n => n && typeof n === "object" && "value" in n ? n.value : n;
const listOf = list => Array.isArray(list) ? list : [];
const recordOf = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const activeFish = fish => speciesByName.has(fish?.name);
function readRift(raw) {
  if (!raw || !Number.isFinite(raw.expiresAt) || raw.expiresAt <= 0
      || !Number.isInteger(raw.left) || raw.left < 0 || raw.left > RIFT_ATTEMPTS) return null;
  let attempt = raw.attempt;
  if (attempt) {
    const fish = attempt.fish, rod = attempt.rod, lure = attempt.lure;
    const species = speciesByName.get(fish?.name);
    const multiplier = savedMultiplier(fish);
    const id = value => typeof value === "string" && value.length > 0;
    const valid = id(attempt.id) && ["active","escaped"].includes(attempt.phase)
      && Number.isFinite(attempt.updatedAt) && species?.location === riftWater.id
      && fish?.location === riftWater.id && fish.rarity === species.rarity && id(fish.castId)
      && Number.isFinite(fish.weight) && multiplier
      && fish.weight >= species.minWeight * multiplier - 0.005
      && fish.weight <= species.maxWeight * multiplier + 0.005
      && Number.isFinite(fish.barSpeed) && fish.barSpeed > 0
      && catalog.rod.some(item => item.id === rod?.id) && catalog.lure.some(item => item.id === lure?.id)
      && [rod.min,rod.max,rod.luck,rod.tipY,lure.luck,lure.bonus].every(Number.isFinite)
      && rod.min >= 0 && rod.max >= rod.min && rod.luck >= 0 && lure.luck >= 0
      && (!rod.skin || readTackle({skins:[rod.skin]}).skins.length === 1)
      && fish.weight >= rod.min - 0.005 && fish.weight <= rod.max + 0.005
      && attempt.snapshot?.location === riftWater.id && Number.isFinite(attempt.snapshot.startedAt)
      && catalog.rod.some(item => item.id === attempt.snapshot.rod)
      && catalog.lure.some(item => item.id === attempt.snapshot.lure)
      && attempt.gear?.rod === rod.id && attempt.gear?.lure === lure.id;
    if (!valid) attempt = null;
    else attempt.mod = catalog.mod.find(item => item.id === attempt.gear.mod) || catalog.mod[0];
  }
  // An invalid receipt cannot be resumed, but the other paid opportunities
  // still belong to this run. Never refund or charge a ticket while loading.
  return { expiresAt:raw.expiresAt, left:raw.left, attempt:attempt || null };
}
// Aggregate weight cannot be reconstructed: the old museum only stored count
// and maximum per species, and some old fish have already been sold.
const FISH_STATS_VERSION = 1;
// The museum keeps the highest status seen for each species, independently
// of its weight record. Old saves may still have specimens even after sales.
function rememberStatus(entry,fish) {
  const status = fish.status || "ธรรมดา";
  rememberFinish(entry,status);
}
function load(raw) {
  const resetStats = raw.fishStatsVersion !== FISH_STATS_VERSION;
  const state = {
    ...raw,
    completedDockQuests: Math.max(0, Math.floor(finite(raw.completedDockQuests))),
    playerId: raw.playerId || "P" + Math.floor(Math.random() * 1e8).toString().padStart(8, "0"),
    money: finite(raw.money, 1500),
    voyage:readVoyage(raw.voyage),
    bag: readBag(raw.bag),
    tackle: readTackle(raw.tackle),
    season: readSeason(raw.season),
    rankWallet: readRankWallet(raw.rankWallet),
    rift: readRift(raw.rift),
    fishStatsVersion: FISH_STATS_VERSION,
    totalCasts: { value: resetStats ? 0 : finite(valueOf(raw.totalCasts)) },
    totalWeight: { value: resetStats ? 0 : finite(valueOf(raw.totalWeight)) },
    heaviestFish: { value: !resetStats && activeFish(valueOf(raw.heaviestFish)) ? valueOf(raw.heaviestFish) : null },
    currentXP: finite(raw.currentXP), currentLevel: Math.max(1, finite(raw.currentLevel, 1)),
    inventory: listOf(raw.inventory).filter(activeFish).map(fish => fish.id ? fish : { ...fish, id: makeId() }),
    recentCatches: listOf(raw.recentCatches).filter(activeFish).slice(0, 3),
    museum: Object.fromEntries(Object.entries(recordOf(raw.museum)).filter(([name]) => speciesByName.has(name))),
    pendingFishing: Object.fromEntries(Object.entries(recordOf(raw.pendingFishing)).filter(([, attempt]) => activeFish(attempt?.fish))),
    // This opt-in preference is saved with the account; old saves start OFF.
    autoSell: {
      ...saleProtections(raw.autoSell),
      enabled: raw.autoSell?.enabled === true,
      maxRarity: rarityKeys.includes(raw.autoSell?.maxRarity) ? raw.autoSell.maxRarity : "common"
    }
  };
  if (raw.finishVersion !== 1) {
    for (const entry of Object.values(state.museum)) rememberFinish(entry,entry?.bestStatus);
    state.finishVersion = 1;
    for (const fish of [...state.inventory,...state.recentCatches,state.heaviestFish.value]) {
      if (fish) rememberStatus(state.museum[fish.name],fish);
    }
    for (const entry of Object.values(state.museum)) {
      if (entry?.finishes?.length === fishStatuses.length) payAlbum(state,entry);
    }
  }
  state.island = readIsland(raw.island,state.museum);
  state.journal = readJournal(raw.journal,state.museum);
  state.pinnedFish = speciesByName.has(raw.pinnedFish) ? raw.pinnedFish : "";
  state.anglerProfile = readPlayerProfile(raw.anglerProfile, state);
  return state;
}

function localData() {
  // A parse error must not turn into a fresh save that overwrites the original.
  return JSON.parse(localStorage.getItem("gameData") || "null") || {};
}
function currentLocal() {
  const raw = localData();
  return raw.inventorySlot ? hydrate(raw) : raw;
}

async function persist() {
  await writeLocal(game);
  window.gameAuth?.syncGameState?.(game);
}
export function refreshGame() {
  const raw = localData();
  if (!raw.inventorySlot) {
    game = load(raw);
    document.dispatchEvent(new Event("club-save"));
    return;
  }
  return withSaveLock(async () => {
    game = load(await currentLocal());
    document.dispatchEvent(new Event("club-save"));
  });
}

// IndexedDB readwrite transactions serialize same-origin writes on WebViews
// without Web Locks. No cross-device guarantee: guest saves are local.
let lockDatabase;
function withSaveLock(change) {
  if (globalThis.navigator?.locks) return navigator.locks.request("fishing-game-save", change);
  if (!globalThis.indexedDB) return Promise.resolve().then(change);
  lockDatabase ||= new Promise((resolve, reject) => {
    const request = indexedDB.open("fishing-save-lock", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("mutex");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Save lock database blocked"));
  });
  return lockDatabase.then(db => new Promise((resolve, reject) => {
    const tx = db.transaction("mutex", "readwrite");
    const request = tx.objectStore("mutex").get("save");
    let result, failure;
    request.onsuccess = () => {
      try { result = change(); }
      catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || new Error("Save lock aborted"));
    tx.onerror = () => reject(tx.error);
  }));
}
// A portable save contains progress only. The ranking capability, leaderboard,
// pending proofs and per-document fishing receipts belong to this browser.
const progressFields = [
  "playerId", "anglerProfile", "money", "currentLevel", "currentXP", "inventory",
  "recentCatches", "museum", "fishStatsVersion", "totalCasts", "totalWeight", "heaviestFish",
  "completedDockQuests", "finishVersion", "voyage", "island", "journal", "pinnedFish", "adminGift", "tackle", "bag", "season", "rankWallet", "rift", "autoSell"
];
const progressKeys = ["quests","lastQuestReroll","lastLocation","lastCheckDate","lastCheckTime","lastBonusTime"];
const progressOnly = state => Object.fromEntries(progressFields.map(key => [key, state[key]]));
async function installProgress(next,extras) {
  const before = Object.fromEntries(progressKeys.map(key => [key, localStorage.getItem(key)]));
  const writeExtras = values => {
    for (const key of progressKeys) {
      if (values[key] === null) localStorage.removeItem(key);
      else localStorage.setItem(key, values[key]);
    }
  };
  try {
    writeExtras(extras);
    await writeLocal(next);
  } catch (error) {
    writeExtras(before);
    throw error;
  }
}

function unsettled(state) {
  return state.rankPending || Object.values(state.pendingFishing || {}).some(cast =>
    cast?.phase === "active" && Date.now() - cast.updatedAt < 300000);
}

// Never initialize an unreadable inventory as an empty one. Resolve the
// reference under the writer lock, and release it before asking for recovery.
async function startup() {
  const raw = localData();
  if (!raw.inventorySlot) return load(raw);
  try { return load(await withSaveLock(currentLocal)); }
  catch (error) {
    const point = await readBackup(raw.playerId).catch(()=>null);
    const saved = localData();
    if (saved.inventorySlot?.id !== raw.inventorySlot.id) return load(await withSaveLock(currentLocal));
    if (point && !unsettled(saved)) {
      const {progress,extras} = readCloudSnapshot(point.data);
      const stamp = new Date(point.time).toLocaleString("th-TH");
      if (progress.playerId === raw.playerId &&
          confirm("เปิดคลังปลาไม่ได้ ต้องการแทนที่ความคืบหน้าด้วยจุดกู้คืน "+stamp+" หรือไม่?")) {
        return withSaveLock(async () => {
          const current = localData();
          if (current.inventorySlot?.id !== raw.inventorySlot.id) return load(await currentLocal());
          const next = load(progress);
          await installProgress(next,extras);
          return next;
        });
      }
    }
    throw error;
  }
}
export let game = await startup().catch(error=>{
  // Do not issue new casts or automatic saves over a failed read.
  const message = document.createElement("section");
  message.className = "panel recovery";
  message.innerHTML = '<h2>เปิดเซฟไม่ได้</h2><p>หยุดบันทึกเพื่อรักษาข้อมูลเดิม ลองปิดเกมแท็บอื่นแล้วตรวจสอบพื้นที่และสิทธิ์จัดเก็บข้อมูลก่อนลองอีกครั้ง</p><button class="primary-btn">ลองอีกครั้ง</button>';
  message.querySelector("button").onclick = () => location.reload();
  document.body.replaceChildren(message);
  throw error;
});

// Serialize wallet/inventory changes across tabs and always read the latest balance.
let pendingWrites = 0;
export const saveWritesPending = () => pendingWrites > 0;
export function changeSave(edit) {
  async function change() {
    const raw = localData();
    game = load(raw.inventorySlot ? await hydrate(raw) : raw);
    // Delete the obsolete archive rather than silently retaining inaccessible quests.
    localStorage.removeItem?.("retiredFishQuests");
    const now = Date.now();
    settleBait(game.tackle, game.currentLevel, now);
    settleSeason(game, now);
    const result = edit(game, now);
    // Spending, purchases and level-ups can start or stop the refill clock.
    settleBait(game.tackle, game.currentLevel, now);
    try { await persist(); }
    catch (error) { game = load(await currentLocal()); throw error; }
    document.dispatchEvent(new Event("club-save"));
    return result;
  }
  pendingWrites++;
  // Preserve the existing save-lock acquisition order.
  try { return withSaveLock(change).finally(() => { pendingWrites--; }); }
  catch (error) { pendingWrites--; throw error; }
}
export const saveReady = changeSave(() => {});

export function cloudSnapshot() {
  const state = unpackLocal(stored("gameData",null));
  if (!state?.playerId) throw new Error("Local save unavailable");
  return JSON.stringify({
    progress: progressOnly(state),
    extras: Object.fromEntries(progressKeys.map(key => [key, localStorage.getItem(key)]))
  });
}
export function readCloudSnapshot(data) {
  const { progress, extras } = JSON.parse(data);
  if (typeof progress?.playerId !== "string" || !progress.playerId || !Number.isFinite(progress.money)
      || !Number.isInteger(progress.currentLevel) || progress.currentLevel < 1
      || !Array.isArray(progress.inventory) || !progress.tackle || !progress.bag || !progress.museum
      || !progressKeys.every(key => extras?.[key] === null || typeof extras?.[key] === "string")
      || (extras.quests !== null && !Array.isArray(JSON.parse(extras.quests)))) {
    throw new Error("Invalid game save");
  }
  return { progress: progressOnly(progress), extras };
}
export function restoreCloudSnapshot(data, previous, isCurrent) {
  const { progress, extras } = readCloudSnapshot(data);
  return withSaveLock(async () => {
    const current = load(await currentLocal());
    // Recheck after waiting for the lock, including casts in other tabs.
    if (!isCurrent() || saveWritesPending() || unsettled(current) || cloudSnapshot() !== previous ||
        !["ready","caught","escaped"].includes(document.getElementById("scene")?.dataset.state)) return false;
    const next = load(progress);
    await installProgress(next,extras);
    game = next;
    return true;
  });
}
window.addEventListener("storage", event => {
  if (event.key === "gameData" || event.key === null) refreshGame();
});
window.addEventListener("pageshow", event => { if (event.persisted) refreshGame(); });

export const xpForLevel = level => Math.floor(50 * level * (level + 1));
export function awardXP(state, amount) {
  state.currentXP += amount;
  while (state.currentXP >= xpForLevel(state.currentLevel)) {
    state.currentXP -= xpForLevel(state.currentLevel);
    state.currentLevel++;
  }
}
export function buyItem(kind, id) {
  return changeSave(state => {
    if (!Object.hasOwn(catalog, kind)) return false;
    const item = catalog[kind].find(item => item.id === id);
    if (!item) return false;
    const owned = state.tackle[gearSlots[kind]];
    if (state.money < item.price || owned?.includes(id)) return false;
    if (kind === "boost" && state.bag.items[id] === Number.MAX_SAFE_INTEGER) return false;
    state.money -= item.price;
    if (kind === "bait") state.tackle.bait += item.quantity;
    else if (kind === "boost") state.bag.items[id] = (state.bag.items[id] || 0) + 1;
    else owned.push(id);
    return true;
  });
}
export function usePotion(id) {
  return changeSave(({bag}, now) => {
    if (!potions.some(p => p.id === id) || !bag.items[id]) return false;
    const next = Math.max(now, bag.expiresAt[id] || 0) + POTION_MS;
    if (!Number.isSafeInteger(next)) return false;
    if (--bag.items[id] === 0) delete bag.items[id];
    bag.expiresAt[id] = next;
    return true;
  });
}
function payExpeditionReward(state,reward) {
  const { items, claimed } = state.bag;
  if (claimed.includes(reward.goal)) return false;
  const grants = Object.entries(reward.items || {});
  if (grants.some(([id,n]) => !Number.isSafeInteger((items[id] || 0) + n))) return false;
  for (const [id,n] of grants) items[id] = (items[id] || 0) + n;
  state.money += reward.money || 0;
  claimed.push(reward.goal);
  return true;
}
export function claimExpeditionReward(goal) {
  return changeSave(state => {
    const reward = expeditionRewards.find(r => r.goal === goal);
    if (!reward || discoveries(state.museum) < goal) return false;
    return payExpeditionReward(state,reward);
  });
}

// Keep the original one-time gift; increase only its potion entitlement.
export const ADMIN_GIFT_POTIONS = 1000;
function grantedGiftPotions(receipt) {
  if (!receipt?.received) return 0;
  const n = receipt.potionQuantity;
  return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}
export function adminGiftPending(state = game) {
  return !state.adminGift?.received || grantedGiftPotions(state.adminGift) < ADMIN_GIFT_POTIONS;
}
function grantGiftPotions(bag, count) {
  for (const {id} of potions)
    bag.items[id] = Math.min(Number.MAX_SAFE_INTEGER, (bag.items[id] || 0) + count);
}
// Receipt and all awarded items use the same locked write across tabs.
export function claimAdminGift(offer) {
  if (offer?.available !== true || !Number.isSafeInteger(offer.season)) return false;
  return changeSave((state,now) => {
    if (!adminGiftPending(state)) return false;
    const {tackle,bag,rankWallet} = state;
    if (state.adminGift?.received) {
      // Existing recipients get the difference, never the original bundle again.
      grantGiftPotions(bag, ADMIN_GIFT_POTIONS - grantedGiftPotions(state.adminGift));
      state.adminGift.potionQuantity = ADMIN_GIFT_POTIONS;
      return true;
    }
    for (const [kind,owned] of Object.entries(gearSlots))
      tackle[owned] = catalog[kind].map(item => item.id);
    const season = offer.season;
    for (const [tier,rodId] of Object.entries(skinRod)) {
      const key = season + "/" + tier;
      if (!tackle.skins.some(s => s.key === key)) tackle.skins.push({key,tier,season,rodId});
    }
    rankWallet.pearl = true;
    const bait = catalog.bait.reduce((total,pack) => total + pack.quantity,0);
    tackle.bait = Math.min(Number.MAX_SAFE_INTEGER,tackle.bait + bait);
    rankWallet.tickets = Math.min(Number.MAX_SAFE_INTEGER,rankWallet.tickets + RIFT_COST);
    grantGiftPotions(bag, ADMIN_GIFT_POTIONS);
    // Unlock unclaimed prizes without inventing catches, rank or quest history.
    for (const reward of expeditionRewards) payExpeditionReward(state,reward);
    state.adminGift = {received:true,receivedAt:now,season,potionQuantity:ADMIN_GIFT_POTIONS,portraits:portraits.map(p => p.id)};
    return true;
  });
}
export function equipItems(selection) {
  return changeSave(({ tackle }) => {
    const changes = Object.entries(selection);
    if (changes.some(([kind, id]) => !Object.hasOwn(gearSlots, kind) || !tackle[gearSlots[kind]].includes(id))) return false;
    Object.assign(tackle, selection);
    return true;
  });
}
// Quote again under the existing save lock. No partial purchase or equip
// on insufficient funds, invalid IDs or a stale quote that would cost more.
export function purchaseLoadout(selection, maxCost) {
  const requested = {rod:selection.rod, lure:selection.lure, mod:selection.mod};
  return changeSave(state => {
    const quote = loadoutQuote(state.tackle, requested);
    if (!quote || !Number.isFinite(maxCost) || quote.cost > maxCost || state.money < quote.cost)
      return {ok:false, cost:0};
    state.money -= quote.cost;
    for (const {kind, item} of quote.missing)
      state.tackle[gearSlots[kind]].push(item.id);
    for (const kind of Object.keys(gearSlots)) state.tackle[kind] = quote[kind].id;
    return {ok:true, cost:quote.cost};
  });
}
export function claimEmergencyBait() {
  return changeSave(state => {
    if (!canClaimBait(state)) return false;
    state.tackle.lastEmergencyAt = Date.now();
    state.tackle.bait++;
    return true;
  });
}
export function savePlayerProfile(name, avatar, frame) {
  return changeSave(state => {
    const clean = cleanPlayerName(name);
    if (!clean || !canWearPortrait(state, portraits.find(p => p.id === avatar))) return false;
    const choice = frame === undefined ? state.anglerProfile.frame || "" : frame;
    if (!canWearFrame(state,choice)) return false;
    state.anglerProfile = { name:clean, avatar };
    if (choice) state.anglerProfile.frame = choice;
    return true;
  });
}

export function equipSkin(rodId,key) {
  return changeSave(({ tackle }) => {
    if (!tackle.ownedRods.includes(rodId)) return false;
    if (key && !tackle.skins.some(s => s.key === key && s.rodId === rodId)) return false;
    if (key) tackle.skinByRod[rodId] = key;
    else delete tackle.skinByRod[rodId];
    return true;
  });
}
export function redeemPearl() {
  return changeSave(({ rankWallet }) => {
    if (rankWallet.pearl || rankWallet.shards < 3) return false;
    rankWallet.shards -= 3;
    rankWallet.pearl = true;
    return true;
  });
}
export function openRift() {
  return changeSave((state,now) => {
    if (riftOpen(state.rift,now)) return { ok:true, resumed:true };
    const { rod,lure } = equipped(state.tackle);
    if (!fishingPool(riftWater.id,rod,lure,null).total) return { error:"range" };
    if (state.rankWallet.tickets < RIFT_COST) return { error:"tickets" };
    state.rankWallet.tickets -= RIFT_COST;
    state.rift = { expiresAt:now + RIFT_DURATION, left:RIFT_ATTEMPTS, attempt:null };
    return { ok:true };
  });
}
function resumedAttempt(attempt) {
  return { ...attempt, rod:attempt.rod, lure:attempt.lure, cost:0 };
}
export function beginCast(location, escapedFish = null, ticket = null) {
  return changeSave((state, now) => {
    const { tackle } = state;
    const { rod:currentRod, lure, mod } = equipped(tackle);
    const rod = escapedFish ? rodForCatch(currentRod,escapedFish) : currentRod;
    const inRift = location === riftWater.id;
    if (inRift && !riftOpen(state.rift, now)) return { error:"closed" };
    if (inRift && state.rift.attempt?.phase === "active") return resumedAttempt(state.rift.attempt);
    // Recheck gear under the save lock after waiting for the online draw.
    if (ticket && (inRift || ticket.gear.rod !== rod.id || ticket.gear.lure !== lure.id ||
        ticket.gear.mod !== mod.id || (ticket.gear.forge?.[rod.id] || 0) !== (rod.level || 0) || ticket.fish.location !== location)) ticket = null;
    const cost = inRift ? 0 : escapedFish ? RETRY_BAIT : castBaitCost(rod);
    if (tackle.bait < cost) return { error: "bait", cost };
    const previous = inRift ? state.rift.attempt : state.pendingFishing[castSession];
    let fish, snapshot;
    if (escapedFish) {
      if (escapedFish.weight < rod.min || escapedFish.weight > rod.max) return { error: "range" };
      if (previous?.phase !== "escaped" || previous.fish?.castId !== escapedFish.castId
          || previous.fish.location !== location
          || fishHP(previous.fish) !== fishHP(escapedFish)
          || JSON.stringify(previous.fish.boosts) !== JSON.stringify(escapedFish.boosts)
          || ["name","rarity","status","weight","weightVersion","location","barSpeed"].some(key => previous.fish[key] !== escapedFish[key])) {
        return { error: "stale" };
      }
      fish = escapedFish; // already validated against the persisted specimen
      snapshot = previous.snapshot;
    } else {
      const buff = inRift ? null : activeBuff(now);
      const applies = buff?.water.id === location;
      const boosts = ticket?.boosts ?? activeBoosts(state.bag, now);
      const drawn = ticket?.fish ?? drawFish(fishingPool(location, rod, lure, buff, boosts));
      if (!drawn) return { error: "range" };
      fish = { ...drawn, castId: makeId(), hp: 100 };
      // Lock effects at the start of the cast. Retries, rift
      // resumes and later sales must never consult the current bag.
      if (boosts.length) fish.boosts = boosts;
      snapshot = { location, rod: rod.id, lure: lure.id, mod: mod.id, luck: rod.luck + lure.luck + boostBonus(boosts, "luck"),
        skin: rod.skin?.key || null, rodLuck: rod.luck, lureLuck: lure.luck, baitCost: cost, buffLevel: applies ? buff.level : 0,
        buffRound: Math.floor(now / BUFF_ROUND_MS), lureEffect: lure.effect, lureBonus: lure.bonus,
        startedAt: now };
    }
    // Lock the extra roll to the original paid cast, including across retries.
    const companion = inRift ? null : escapedFish ? previous.companion :
      ticket ? ticket.companion : companionRoll(now);
    const attempt = { id: makeId(), fish, snapshot, companion, phase: "active", updatedAt: now,
      gear: { rod: rod.id, lure: lure.id, mod: mod.id, lureEffect: lure.effect, lureBonus: lure.bonus, baitCost: cost } };
    // Abandoned/reloaded documents cannot accumulate receipts indefinitely.
    for (const [key, entry] of Object.entries(state.pendingFishing)) {
      if (!entry || now - entry.updatedAt > 7 * 86400000) delete state.pendingFishing[key];
    }
    if (inRift) {
      state.rift.left--;
      state.rift.attempt = { ...attempt,rod,lure,mod };
    } else state.pendingFishing[castSession] = attempt;
    tackle.bait -= cost;
    return { id: attempt.id, fish, rod, lure, mod, snapshot, cost, ticket };
  });
}
function attemptFor(state,id,now) {
  if (state.pendingFishing[castSession]?.id === id) return state.pendingFishing[castSession];
  if (riftOpen(state.rift,now) && state.rift.attempt?.id === id) return state.rift.attempt;
  return null;
}
export function escapeCast(id, hp) {
  return changeSave((state,now) => {
    const attempt = attemptFor(state,id,now);
    if (!attempt || attempt.id !== id || attempt.phase !== "active") return false;
    attempt.fish.hp = Math.min(fishHP(attempt.fish), fishHP({hp}));
    attempt.phase = "escaped";
    attempt.updatedAt = Date.now();
    return true;
  });
}
// Only the currently paid, active attempt can land. The receipt is consumed
// before applying inventory/XP/quests in the same origin save lock.
export function finishCast(id, onCatch = () => 0, hp, proof = null, perfects = 0) {
  return changeSave((state,now) => {
    const attempt = attemptFor(state,id,now);
    if (!attempt || attempt.id !== id || attempt.phase !== "active") return null;
    const fish = attempt.fish;
    fish.hp = Math.min(fishHP(fish), fishHP({hp}));
    const companion = companionIds.includes(attempt.companion) ? attempt.companion : null;
    if (companion) state.journal.companions[companion]++;
    const landing = recordCatch(state, { ...fish, fishingSnapshot: { ...attempt.snapshot, finalGear: attempt.gear } }, perfects);
    const perfectPercent = perfectXPPercent(perfects);
    const perfectXP = landing.xp - catchXP(fish);
    const completed = onCatch(state, fish);
    let rank = null;
    if (fish.location === riftWater.id) state.rift.attempt = null;
    else {
      if (proof) state.rankPending = proof;
      else if (!state.onlineRank) rank = creditCatch(state.season,fish,now);
      delete state.pendingFishing[castSession];
    }
    const titleUnlocked = landing.first && collectionAt(state.museum,fish.location).complete;
    const chest = findChest(state);
    return { fish, ...landing, chest, completed, rank, perfectPercent, perfectXP, companion, titleUnlocked };
  });
}

// The chosen tier is inclusive: common through the selected rarity.
export function autoSellEligible(setting, rarity) {
  const tier = rarityKeys.indexOf(setting?.maxRarity);
  const candidate = rarityKeys.indexOf(rarity);
  return setting?.enabled === true && tier >= 0 && candidate >= 0 && candidate <= tier;
}
function saleProtections(setting) {
  return Object.fromEntries(["special","first","record"].filter(key=>setting?.[key] === true).map(key=>[key,true]));
}
export function configureAutoSell(next) {
  if (typeof next?.enabled !== "boolean" || !rarityKeys.includes(next.maxRarity))
    return Promise.reject(new TypeError("Invalid auto-sell setting"));
  return changeSave(state => {
    state.autoSell = { ...saleProtections(next), enabled: next.enabled, maxRarity: next.maxRarity };
    return { ...state.autoSell };
  });
}
export function recordCatch(state, fish, perfects = 0) {
  const species = speciesByName.get(fish?.name);
  if (!species) throw new Error("Cannot record an unavailable fish");
  // Check under the same save lock that increments the museum count. Selling,
  // retrying and changing status can never make the same species new again.
  const first = !hasCaught(state.museum,fish.name);
  const entry = first ? { count: 0, heaviest: 0 } : state.museum[fish.name];
  const record = !first && fish.weight > entry.heaviest;
  const discoveryGold = first ? firstCatchGold[species.rarity] : 0;
  const { barSpeed, castId, ...specimen } = fish;
  const catchItem = { ...specimen, id: makeId() };
  const opts = state.autoSell;
  const protect = (opts?.first && first) || (opts?.record && record) ||
    (opts?.special && fishStatuses.slice(1).some(([name]) => name === fish.status));
  const autoSell = !protect && autoSellEligible(opts,catchItem.rarity);
  if (protect && opts.enabled) catchItem.locked = true;
  const autoSale = autoSell ? priceOf(catchItem) : 0;
  if (autoSell) state.money += autoSale;
  else state.inventory.push(catchItem);
  state.money += discoveryGold;
  state.recentCatches = [{ ...catchItem, discoveryGold }, ...state.recentCatches].slice(0, 3);
  state.totalCasts.value++;
  state.totalWeight.value += fish.weight;
  if (!state.heaviestFish.value || fish.weight > state.heaviestFish.value.weight) {
    state.heaviestFish.value = catchItem;
  }
  entry.count++;
  rememberStatus(entry,fish);
  const album = payAlbum(state,entry);
  if (fish.weight > entry.heaviest || !entry.lastCaught) {
    entry.heaviest = Math.max(entry.heaviest, fish.weight);
    entry.lastCaught = new Date().toISOString();
  }
  state.museum[fish.name] = entry;
  const xp = catchXP(fish, perfects);
  awardXP(state, xp);
  return { xp, first, record, discoveryGold, autoSale, album };
}

export function lockFish(id,locked) {
  return changeSave(state => {
    const fish = state.inventory.find(f=>f.id === id);
    if (!fish || typeof locked !== "boolean") return false;
    fish.locked = locked;
    return true;
  });
}
export function sellFish(ids) {
  const selected = new Set(ids);
  return changeSave(state => {
    const sold = state.inventory.filter(fish => !fish.locked && selected.has(fish.id));
    const earnings = sold.reduce((sum, fish) => sum + priceOf(fish), 0);
    state.inventory = state.inventory.filter(fish => fish.locked || !selected.has(fish.id));
    state.money += earnings;
    return { count: sold.length, earnings };
  });
}
export function museumDiscoveryCounts() {
  return { active: Object.keys(game.museum).filter(name => speciesByName.has(name)).length };
}
export function museumFish() {
  return Object.entries(game.museum).filter(([name]) => speciesByName.has(name)).map(([name, record]) => {
    const species = speciesByName.get(name);
    return { ...species, ...record, status:record.bestStatus, name, rarity: species.rarity, location: species.location };
  });
}

// Even-hour gifts use the same keys as the original game.
export function claimTimeBonus(now = new Date()) {
  return changeSave(state => {
    const day = now.toDateString();
    const hour = now.getHours();
    const previousDay = localStorage.getItem("lastCheckDate");
    const previousHour = Number(localStorage.getItem("lastCheckTime") ?? -1);
    const start = !previousDay ? hour : previousDay === day ? previousHour + 1 : 0;
    let reward = 0;
    for (let h = start; h < hour; h++) if (h % 2 === 0) reward += 500;
    const key = hour + " " + day;
    if (hour % 2 === 0 && localStorage.getItem("lastBonusTime") !== key) {
      reward += 500;
      localStorage.setItem("lastBonusTime", key);
    }
    localStorage.setItem("lastCheckDate", day);
    localStorage.setItem("lastCheckTime", String(hour));
    state.money += reward;
    return reward;
  });
}
