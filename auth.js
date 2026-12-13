import { cloudSnapshot, readCloudSnapshot, restoreCloudSnapshot, saveReady, stored } from "./js/save.js";

// ใส่ค่า Web App จาก Firebase Console แล้วเปิด Google และ Firestore ตาม docs/firebase.md
// ห้ามใส่ private key หรือบัญชีบริการในไฟล์นี้
const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};
const configured = ["apiKey","authDomain","projectId","appId"].every(key => FIREBASE_CONFIG[key]);
const sdk = "https://www.gstatic.com/firebasejs/10.13.0/";
const linkKey = "club.cloud." + FIREBASE_CONFIG.projectId;
const localOnly = "บันทึกเกมในเครื่องนี้";
const account = window.gameAuth = {
  profile: null, isGoogleLoginEnabled: configured, state: "guest", message: localOnly,
  signInWithGoogle, signOut, syncGameState: scheduleSave,
  check: () => sync("check"), useDevice: () => sync("overwrite"), useCloud: () => sync("restore")
};

let auth, identity, store, db, session, timer;
function status(state, message) {
  account.state = state;
  account.message = message;
  account.canRestore = Boolean(session?.choice?.data);
  document.dispatchEvent(new Event("club-profile"));
}
function current(active) {
  return active && session === active && auth.currentUser?.uid === active.uid;
}
async function connect() {
  status("login", "กำลังเชื่อมต่อ Google…");
  try {
    const [app, users, database] = await Promise.all([
      import(sdk + "firebase-app.js"), import(sdk + "firebase-auth.js"), import(sdk + "firebase-firestore-lite.js")
    ]);
    const firebase = app.initializeApp(FIREBASE_CONFIG);
    identity = users;
    auth = users.getAuth(firebase);
    store = database;
    db = database.getFirestore(firebase);
    await saveReady;
    users.onAuthStateChanged(auth, user => {
      clearTimeout(timer);
      session = null;
      account.profile = null;
      if (!user) return status("guest", localOnly);
      account.profile = { username: user.displayName || user.email?.split("@")[0] || "นักตกปลา", email: user.email };
      session = { uid: user.uid, ref: store.doc(db, "gameSaves", user.uid), revision: null, saved: null };
      sync("check");
    });
  } catch {
    status("guest", "เชื่อมต่อ Google ไม่สำเร็จ · " + localOnly);
  }
}
async function signInWithGoogle() {
  if (!configured) return status("guest", "ยังไม่เปิดบริการ Google · " + localOnly);
  if (!auth) return connect();
  status("login", "กำลังเข้าสู่ระบบ…");
  try {
    await identity.signInWithPopup(auth, new identity.GoogleAuthProvider());
  } catch (error) {
    if (session) return;
    const reason = error.code === "auth/popup-closed-by-user" ? "ยกเลิกการเข้าสู่ระบบ"
      : error.code === "auth/popup-blocked" ? "กรุณาอนุญาตป๊อปอัป Google" : "เข้าสู่ระบบไม่ได้";
    status("guest", reason + " · " + localOnly);
  }
}
async function signOut() {
  clearTimeout(timer);
  try { await identity.signOut(auth); }
  catch { status("error", "ออกจากระบบไม่สำเร็จ ลองอีกครั้ง"); }
}

function remoteSave(doc) {
  if (!doc.exists()) return { revision: 0, data: null };
  const value = doc.data();
  if (value.schema !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 1)
    throw new Error("Unsupported cloud save");
  const { progress } = readCloudSnapshot(value.data);
  return { revision: value.revision, data: value.data, level: progress.currentLevel };
}
function choose(active, remote) {
  active.choice = remote;
  status("conflict", remote.data
    ? "พบเซฟคลาวด์เลเวล " + remote.level + " ที่ต่างจากในเครื่อง เลือกเซฟที่ต้องการใช้"
    : "เซฟในเครื่องเคยเชื่อมกับบัญชีอื่น ยืนยันก่อนอัปโหลด");
}
function remember(active, revision, data) {
  const { progress } = readCloudSnapshot(data);
  localStorage.setItem(linkKey, JSON.stringify({ uid: active.uid, playerId: progress.playerId, revision }));
  active.saved = data;
  active.revision = revision;
  active.choice = null;
}
function scheduleSave() {
  if (!session) return;
  if (session.busy) { session.changed = true; return; }
  if (account.state !== "synced") return;
  clearTimeout(timer);
  timer = setTimeout(() => sync("auto"), 2000);
}
if (configured) {
  connect();
  window.addEventListener("online", () => { if (account.state === "error") sync("check"); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && account.state === "synced") sync("auto");
  });
}

// Only a matching device/account/revision may resume automatic writes.
// A server read alone cannot guard against a second device saving after it.
async function sync(action) {
  const active = session;
  if (!current(active) || active.busy) return;
  const choice = active.choice;
  if ((action === "overwrite" || action === "restore") && !choice) return;
  if (action === "auto" && account.state !== "synced") return;
  if (action === "auto" && !["ready", "caught", "escaped"].includes(document.getElementById("scene")?.dataset.state))
    return scheduleSave();
  clearTimeout(timer);
  active.busy = true;
  active.changed = false;
  try {
    const data = cloudSnapshot();
    if (action === "auto" && data === active.saved) return;
    const { progress } = readCloudSnapshot(data);
    status("syncing", "กำลังตรวจสอบเซฟคลาวด์…");
    let expected = active.revision;
    if (action === "check" || action === "restore") {
      // Lite reads from the server without opening a live listener across reloads.
      const remote = remoteSave(await store.getDoc(active.ref));
      if (!current(active)) return;
      if (action === "restore") {
        if (!remote.data || choice.revision !== remote.revision) return choose(active, remote);
        const ok = await restoreCloudSnapshot(remote.data, data, () => current(active));
        if (!current(active)) return;
        if (!ok) return status("conflict", "เกมกำลังเปลี่ยนแปลง ลองอีกครั้งเมื่อจบการตกปลา");
        remember(active, remote.revision, remote.data);
        location.reload();
        return;
      }
      const link = stored(linkKey, null);
      const matches = link?.uid === active.uid && link.playerId === progress.playerId;
      if (remote.data === data) {
        remember(active, remote.revision, data);
        return status("synced", "เซฟตรงกับคลาวด์แล้ว · บันทึกอัตโนมัติ");
      }
      if (remote.revision ? !matches || link.revision !== remote.revision : link && !matches)
        return choose(active, remote);
      expected = remote.revision;
    } else if (action === "overwrite") {
      expected = choice.revision;
    }
    if (new TextEncoder().encode(data).length > 900000)
      return status("error", "เซฟใหญ่เกินไป ลองขายปลาในคลังแล้วบันทึกอีกครั้ง");
    const result = await store.runTransaction(db, async tx => {
      const remote = remoteSave(await tx.get(active.ref));
      if (!current(active)) throw new Error("Account changed");
      if (remote.data === data || remote.revision !== expected) return remote;
      const next = { schema: 1, revision: expected + 1, data, savedAt: store.serverTimestamp() };
      tx.set(active.ref, next);
      return next;
    });
    if (!current(active)) return;
    if (result.data !== data) return choose(active, result);
    remember(active, result.revision, data);
    status("synced", "บันทึกบนคลาวด์แล้ว · บันทึกอัตโนมัติ");
  } catch {
    if (current(active)) status("error", "ซิงก์ไม่สำเร็จ · เซฟในเครื่องยังอยู่");
  } finally {
    active.busy = false;
    if (current(active) && active.changed) scheduleSave();
  }
}
