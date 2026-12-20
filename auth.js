import { byteLength, CLOUD_LIMIT, packCloud, unpackCloud } from "./js/cloud-codec.js";
import { cloudSnapshot, readCloudSnapshot, restoreCloudSnapshot, saveReady, stored } from "./js/save.js";

// Workers use Google OAuth with server-side credentials by default. Only set
// these public fields to opt into Firebase on a standalone static site.
// ห้ามใส่ private key หรือบัญชีบริการในไฟล์นี้
const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};
const useFirebase = ["apiKey","authDomain","projectId","appId"].every(key => FIREBASE_CONFIG[key]);
const sdk = "https://www.gstatic.com/firebasejs/10.13.0/";
const linkKey = "club.cloud." + (useFirebase ? FIREBASE_CONFIG.projectId : "worker");
const modeKey = "club.saveMode";
const url = new URL(location.href);
const loginResult = url.searchParams.get("login");
const loginReason = url.searchParams.get("reason");
if (loginResult) {
  url.searchParams.delete("login");
  url.searchParams.delete("reason");
  history.replaceState(history.state, "", url);
}
const loginErrors = new Map([
  ["config","ระบบ Google Login ยังตั้งค่าไม่ครบ (CONFIG)"],
  ["flow","ไม่พบคุกกี้ยืนยันการล็อกอิน หรือหมดเวลา กรุณาลองใหม่ในแท็บเดิม (FLOW)"],
  ["state","คำขอเข้าสู่ระบบไม่ตรงกัน กรุณาลองใหม่ในแท็บเดียว (STATE)"],
  ["client","Google ไม่ยอมรับ Client ID หรือ Client Secret กรุณาตรวจการตั้งค่า (CLIENT)"],
  ["grant","Google ไม่ยอมรับรหัสเข้าสู่ระบบ กรุณาลองใหม่ (GRANT)"],
  ["redirect","Redirect URI ใน Google Cloud ไม่ตรงกับเว็บเกม (REDIRECT)"],
  ["token","แลก Token กับ Google ไม่สำเร็จ (TOKEN)"],
  ["provider","Google ปฏิเสธคำขอ กรุณาตรวจสิทธิ์บัญชี (PROVIDER)"],
  ["profile","อ่านข้อมูลบัญชี Google ไม่สำเร็จ (PROFILE)"],
  ["identity","Google ไม่ส่งข้อมูลอีเมลที่ยืนยันแล้ว (IDENTITY)"],
  ["session","บันทึกเซสชันไม่ได้ กรุณาตรวจการอนุญาตคุกกี้ (SESSION)"]
]);
const localOnly = "บันทึกเกมในเครื่องนี้";
const account = window.gameAuth = {
  profile:null, state:"guest", message:localOnly,
  showWelcome: Boolean(loginResult) || !localStorage.getItem(modeKey),
  playAsGuest() {
    localStorage.setItem(modeKey,"guest");
    account.showWelcome = false;
  },
  signInWithGoogle, signOut, syncGameState: scheduleSave,
  check: () => sync("check"), useDevice: () => sync("overwrite"), useCloud: () => sync("restore")
};

let auth, identity, store, db, session, timer, workerEnabled = false;
function status(state, message) {
  account.state = state;
  account.message = message;
  account.canRestore = Boolean(session?.choice?.data);
  document.dispatchEvent(new Event("club-profile"));
}
function current(active) {
  return active && session === active && (!useFirebase || auth.currentUser?.uid === active.uid);
}
function setUser(user, message = localOnly) {
  clearTimeout(timer);
  session = null;
  account.bytes = null;
  account.friendUid = !useFirebase && user?.uid || null;
  account.profile = null;
  if (!user) return status("guest",message);
  localStorage.setItem(modeKey,"google");
  account.profile = { username:user.username || user.displayName || user.email?.split("@")[0] || "นักตกปลา", email:user.email };
  session = { uid:user.uid, ref:useFirebase ? store.doc(db,"gameSaves",user.uid) : null, revision:null, saved:null };
  sync("check");
}
async function workerSession() {
  const response = await fetch("./api/auth/session",{cache:"no-store",signal:AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error("Login unavailable");
  const {enabled,user} = await response.json();
  workerEnabled = enabled === true;
  return user;
}
async function connect() {
  status("login", "กำลังเชื่อมต่อ Google…");
  try {
    if (!useFirebase) {
      const [user] = await Promise.all([workerSession(), saveReady]);
      const message = loginResult === "cancelled" ? "ยกเลิกการเข้าสู่ระบบแล้ว"
        : loginResult && !user ? (loginErrors.get(loginReason) ||
          (loginResult === "ok" ? loginErrors.get("session")
            : !workerEnabled || loginResult === "unavailable" ? loginErrors.get("config")
            : "เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้งได้")) : localOnly;
      return setUser(user,message);
    }
    const [app, users, database] = await Promise.all([
      import(sdk + "firebase-app.js"), import(sdk + "firebase-auth.js"), import(sdk + "firebase-firestore-lite.js")
    ]);
    const firebase = app.initializeApp(FIREBASE_CONFIG);
    identity = users;
    auth = users.getAuth(firebase);
    store = database;
    db = database.getFirestore(firebase);
    await saveReady;
    users.onAuthStateChanged(auth, user => setUser(user));
  } catch {
    status("guest", loginResult && !useFirebase ? "ตรวจสอบเซสชันกับเซิร์ฟเวอร์ไม่สำเร็จ (WORKER)"
      : loginResult || useFirebase ? "เชื่อมต่อ Google ไม่สำเร็จ · " + localOnly : localOnly);
  }
}
async function signInWithGoogle() {
  if (!useFirebase) {
    if (!workerEnabled) {
      status("login","กำลังเชื่อมต่อ Google…");
      const user = await workerSession().catch(() => null);
      if (user) return setUser(user);
      if (!workerEnabled) return status("guest","เชื่อมต่อ Google ไม่ได้ในขณะนี้ · " + localOnly);
    }
    if (!["ready","caught","escaped"].includes(document.getElementById("scene")?.dataset.state))
      return status("guest","กรุณาตกปลาให้จบก่อนเข้าสู่ระบบ");
    status("login","กำลังเปิด Google…");
    location.assign("./api/auth/google?screen=" + encodeURIComponent(location.hash.slice(1)));
    return;
  }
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
  try {
    if (useFirebase) await identity.signOut(auth);
    else {
      const response = await fetch("./api/auth/logout",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error("Logout failed");
      setUser(null);
    }
    account.playAsGuest();
  }
  catch { status("error", "ออกจากระบบไม่สำเร็จ ลองอีกครั้ง"); }
}

async function remoteSave(value) {
  if (!value) return { revision: 0, data: null };
  if ((useFirebase && value.schema !== 1) || !Number.isSafeInteger(value.revision) || value.revision < 1)
    throw new Error("Unsupported cloud save");
  const data = await unpackCloud(value.data);
  const { progress } = readCloudSnapshot(data);
  return { revision: value.revision, data, level: progress.currentLevel };
}
async function workerSave(active, write) {
  const response = await fetch("./api/auth/save",{
    method:write ? "PUT" : "GET", cache:"no-store", signal:AbortSignal.timeout(15000),
    headers:{"X-Cast-Account":active.uid, "Content-Type":"application/json"},
    body:write ? JSON.stringify({expected:write.expected,data:write.packed}) : undefined
  });
  if (response.status === 401 && current(active)) setUser(null,"บัญชีเปลี่ยนหรือหมดเวลา กรุณาเข้าสู่ระบบอีกครั้ง");
  if (!response.ok && response.status !== 409) throw new Error("Cloud save unavailable");
  const result = await response.json();
  if (!write) return remoteSave(result);
  if (response.status === 409) return remoteSave(result.save);
  if (!Number.isSafeInteger(result.revision)) throw new Error("Missing revision");
  return {revision:result.revision, data:write.data};
}
async function firebaseSave(active, write) {
  if (!write) return remoteSave((await store.getDoc(active.ref)).data());
  return store.runTransaction(db,async tx => {
    const remote = await remoteSave((await tx.get(active.ref)).data());
    if (!current(active)) throw new Error("Account changed");
    if (remote.data === write.data || remote.revision !== write.expected) return remote;
    const next = { schema:1, revision:write.expected+1, data:write.packed, savedAt:store.serverTimestamp() };
    tx.set(active.ref,next);
    return {revision:next.revision,data:write.data};
  });
}
const accessSave = useFirebase ? firebaseSave : workerSave;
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
  if (account.state === "error" && account.bytes > CLOUD_LIMIT) {
    clearTimeout(timer);
    timer = setTimeout(() => sync("check"),2000);
    return;
  }
  if (account.state !== "synced") return;
  clearTimeout(timer);
  timer = setTimeout(() => sync("auto"), 2000);
}
connect();
window.addEventListener("online", () => { if (account.state === "error") sync("check"); });
window.addEventListener("pageshow", event => {
  if (!useFirebase && event.persisted) connect();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && account.state === "synced") sync("auto");
});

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
    const packed = await packCloud(data);
    if (!current(active)) return;
    account.bytes = byteLength(packed);
    let expected = active.revision;
    if (action === "check" || action === "restore") {
      const remote = await accessSave(active);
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
    if (account.bytes > CLOUD_LIMIT)
      return status("error", "เซฟใหญ่เกินไป ลองขายปลาในคลังแล้วบันทึกอีกครั้ง");
    const result = await accessSave(active,{expected,data,packed});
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
