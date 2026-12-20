// Small saves retain their original on-disk format. Web Locks serialize
// large inventory swaps across tabs. Commit the alternate slot to IndexedDB
// before publishing a pointer, so a failed write leaves the old slot usable.
let database, cached;
function open() {
  if (!database) database = new Promise((resolve,reject) => {
    const req = indexedDB.open("cast-club-vault",1);
    req.onupgradeneeded = () => req.result.createObjectStore("records");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  }).catch(error => { database = undefined; throw error; });
  return database;
}
async function record(key,value) {
  const db = await open();
  return new Promise((resolve,reject) => {
    const tx = db.transaction("records",value === undefined ? "readonly" : "readwrite");
    const store = tx.objectStore("records");
    const req = value === undefined ? store.get(key) : store.put(value,key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error || new Error("Vault unavailable"));
  });
}
export const backup = (id,data) => record("backup/"+id,{time:Date.now(),data});
export const readBackup = id => record("backup/"+id);
export function unpackLocal(raw) {
  if (!raw?.inventorySlot) return raw;
  const {inventorySlot, ...state} = raw;
  if (cached?.id !== inventorySlot.id || !cached) throw new Error("Inventory changed in another tab");
  state.inventory = JSON.parse(cached.inventory);
  return state;
}
export async function hydrate(raw) {
  const slot = raw?.inventorySlot;
  if (slot && (!cached || slot.id !== cached.id)) {
    const row = await record(slot.key);
    if (!row || row.id !== slot.id || !Array.isArray(JSON.parse(row.inventory)))
      throw new Error("Inventory unavailable");
    cached = row;
  }
  return unpackLocal(raw);
}
export async function writeLocal(state) {
  const json = JSON.stringify(state);
  const spill = globalThis.navigator?.locks && globalThis.indexedDB;
  const set = text => localStorage.setItem("gameData",text);
  if (!spill || json.length < 1800000) {
    try { set(json); cached = undefined; return; }
    catch (error) { if (!spill || error.name !== "QuotaExceededError") throw error; }
  }
  const old = JSON.parse(localStorage.getItem("gameData") || "null")?.inventorySlot;
  const key = old?.key === "fish-a" ? "fish-b" : "fish-a";
  const {inventory,...small} = state;
  const id = crypto.randomUUID();
  const row = {id,inventory:JSON.stringify(inventory)};
  try { await record(key,row); }
  catch { set(json); cached = undefined; return; }
  set(JSON.stringify({...small,inventorySlot:{id,key}}));
  cached = row;
}
