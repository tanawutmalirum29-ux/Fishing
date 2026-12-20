import { tankView } from "./island.js";
import { activeBoosts } from "./items.js";
import { equipped } from "./equipment.js";
import { publicCatch, publicGear } from "./profiles.js";
import { game, changeSave } from "./save.js";
import { paySeason } from "./rank-season.js";

let queue = Promise.resolve(), offlineUntil = 0, lastSync = 0, unavailable = false;
export let rankConnected = false;
export let serverOffset = 0;
export const currentSeason = () => game.onlineRank?.season || game.season;
export const rankNow = () => Date.now() + serverOffset;

// Keep this random capability separate from the visible ID, account and save.
// Two new tabs should share the same guest even on their very first visit.
function guestKey() {
  const storageKey = "club.rank.guest";
  const existing = localStorage.getItem(storageKey);
  if (existing) return existing;
  const key = crypto.randomUUID();
  localStorage.setItem(storageKey,key);
  return key;
}
function serialize(work) {
  const run = () => navigator.locks ? navigator.locks.request("club-rank",work) : work();
  queue = queue.then(run,run).catch(() => null);
  return queue;
}
async function request(action,fields = {}) {
  if (unavailable || Date.now() < offlineUntil) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),action === "cast" ? 2300 : 4500);
  try {
    const { rod } = equipped(game.tackle);
    const showcase = action === "cast" ? undefined : {
      ...publicGear(rod.id,rod.skin), heaviest:publicCatch(game.heaviestFish.value)
    };
    const response = await fetch("./api/rank/" + action,{
      method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
      body:JSON.stringify({key:guestKey(),...game.anglerProfile,title:game.journal.title,aura:game.journal.aura,showcase,...fields}),signal:controller.signal
    });
    if ([404,405,501].includes(response.status)) unavailable = true; // Static build
    if (response.status === 409 || response.status === 429) return {error:true};
    if (!response.ok) throw new Error("Offline");
    const data = await response.json();
    if (action === "cast" ? !data.ticket : !data.season || !Array.isArray(data.board))
      throw new Error("Rank data");
    rankConnected = true;
    return data;
  } catch {
    offlineUntil = Date.now()+10000;
    rankConnected = false;
    document.dispatchEvent(new Event("club-ranks"));
    return null;
  } finally { clearTimeout(timeout); }
}
async function applyBoard(data,proof) {
  if (!data) return;
  if (!data.error) {
    lastSync = Date.now();
    serverOffset = data.now-lastSync;
  }
  await changeSave(state => {
    if (proof && proof.ticket === state.rankPending?.ticket) delete state.rankPending;
    if (data.error || state.onlineRank?.now > data.now) return;
    const {now,season,board,place,cutoff,boss} = data;
    state.onlineRank = {now,season,board,place,cutoff,boss};
    if (Number.isSafeInteger(boss?.best)) state.journal.best = Math.max(state.journal.best,boss.best);
    for (const finished of data.closed) paySeason(state,finished,finished.place);
  });
}
async function flush() {
  const proof = game.rankPending;
  if (!proof) return null;
  const data = await request("land",{proof});
  await applyBoard(data,proof);
  return data;
}
export function syncRanks(force = false) {
  return serialize(async () => {
    if (game.rankPending && (await flush())?.credit) return;
    if (force || !lastSync || Date.now()-lastSync > 10000)
      await applyBoard(await request("board"));
  });
}
export function requestTicket(water,retry) {
  return serialize(async () => {
    // Pending results are retried before issuing another ticket, including
    // after a dropped response, page restore or a second tab coming online.
    if (game.rankPending) await flush();
    if (game.rankPending) return null;
    const {rod,lure,mod} = equipped(game.tackle);
    const result = await request("cast",{water,room,rod:rod.id,lure:lure.id,mod:mod.id,
      level:rod.level,skin:rod.skin?.tier,boosts:activeBoosts(game.bag),retry});
    return result?.ticket || null;
  });
}
export const submitCatch = () => serialize(flush);
export function startRanking() {
  syncRanks();
  const loadout = () => game.tackle.rod + "/" + (game.tackle.skinByRod[game.tackle.rod] || "");
  let lastGear = loadout();
  document.addEventListener("club-save", () => {
    const gear = loadout();
    if (lastGear === gear) return;
    lastGear = gear;
    syncRanks(true);
  });
  window.addEventListener("online", () => { offlineUntil = 0; syncRanks(true); });
  window.addEventListener("pageshow", event => { if (event.persisted) syncRanks(true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncRanks(); });
  document.addEventListener("club-identity", () => syncRanks(true));
}

// An optional snapshot shared explicitly by the player. Friend requests must
// never hold up a cast, flush a receipt, or flip the ranking offline flag.
export async function friendRequest(op,target) {
  try {
    const fields = {key:guestKey(),op,target};
    if (op === "publish") {
      Object.assign(fields,{name:game.anglerProfile.name,avatar:game.anglerProfile.avatar,view:tankView(game)});
    }
    const account = window.gameAuth?.friendUid;
    const response = await fetch("./api/rank/friends",{
      method:"POST",headers:{"Content-Type":"application/json",...(account ? {"X-Cast-Account":account} : {})},cache:"no-store",
      body:JSON.stringify(fields),signal:AbortSignal.timeout(6000)
    });
    if (account !== window.gameAuth?.friendUid || response.status === 401) return {error:"session"};
    if (response.status === 409) return await response.json();
    if (response.ok) {
      const data = await response.json();
      if (data.code === null || (data.code && Array.isArray(data.players) && Array.isArray(data.pending))) return data;
    }
  } catch { /* The local island is usable without a Worker. */ }
  return {error:"offline"};
}

// Only this tab's live match participates in its new casts.
let room;
export function setActiveRoom(code) { room = code; }
export async function roomRequest(op,code) {
  try {
    const {hair,outfit} = game.voyage;
    const response = await fetch("./api/rank/room",{
      method:"POST", headers:{"Content-Type":"application/json"},cache:"no-store",
      body:JSON.stringify({op,code,key:guestKey(),name:game.anglerProfile.name,hair,outfit}),
      signal:AbortSignal.timeout(6000)
    });
    if (response.ok || response.status===409) return await response.json();
  } catch { /* A local game is still playable. */ }
  return {error:"offline"};
}
