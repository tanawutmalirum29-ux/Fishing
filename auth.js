(function () {
  "use strict";

  // ============================================================
  // 🔑 Google Login (Firebase Authentication)
  // ------------------------------------------------------------
  // ตอนนี้ยังไม่ได้ตั้งค่า (FIREBASE_CONFIG ว่างอยู่) เกมจึงเล่นได้
  // เลยทันทีแบบ "ผู้เล่นทั่วไป (Guest)" โดยเซฟลง localStorage ตามปกติ
  // ปุ่ม "เข้าสู่ระบบด้วย Google" จะโชว์ข้อความ "เร็วๆ นี้" ไปก่อน
  //
  // เมื่อพร้อม deploy จริงแล้วอยากเปิดใช้ Google Login ให้ทำตามนี้:
  //   1) ไปสร้างโปรเจกต์ที่ https://console.firebase.google.com
  //   2) เมนู Build > Authentication > Sign-in method > เปิด "Google"
  //   3) ไปที่ Project settings > General > Your apps > เพิ่ม Web App
  //      แล้วคัดลอกค่า config (apiKey, authDomain, projectId, ...)
  //      มาแปะแทนที่ FIREBASE_CONFIG ด้านล่างนี้
  //   4) ในหน้า Authentication > Settings > Authorized domains
  //      เพิ่มโดเมนที่ deploy จริง (เช่น โดเมนจาก Replit) เข้าไปด้วย
  //   5) แค่นี้ปุ่ม Google Login จะทำงานได้เลย ไม่ต้องแก้โค้ดส่วนอื่น
  //
  // *ไม่ต้องมี backend/server ของตัวเองก็ใช้ Google Login ได้*
  // (Firebase Authentication ทำงานฝั่ง client ล้วนๆ)
  // ============================================================
  const FIREBASE_CONFIG = {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
  };
  const GOOGLE_LOGIN_ENABLED = Boolean(FIREBASE_CONFIG.apiKey);
  const FIREBASE_SDK_VERSION = "10.13.0";

  const PROFILE_CACHE_KEY = "fishing888.profile";

  function byId(id) {
    return document.getElementById(id);
  }

  let statusHideTimer = null;
  function setStatus(message, isError) {
    const status = byId("authStatus");
    if (!status) return;
    if (statusHideTimer) {
      clearTimeout(statusHideTimer);
      statusHideTimer = null;
    }
    status.textContent = message || "";
    status.classList.toggle("is-error", Boolean(isError));
    status.hidden = !message;
    if (message && !isError) {
      statusHideTimer = setTimeout(() => { status.hidden = true; }, 3500);
    }
  }

  // === โปรไฟล์ที่แคชไว้ในเครื่อง (guest หรือบัญชี Google ที่เคยล็อกอิน) ===
  function loadCachedProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY) || "null");
    } catch {
      return null;
    }
  }

  function saveCachedProfile(profile) {
    if (profile) {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(PROFILE_CACHE_KEY);
    }
  }

  // === Firebase (โหลดแบบ lazy เฉพาะตอนตั้งค่าแล้ว/กดล็อกอิน) ===
  let firebaseAuthPromise = null;

  function loadFirebaseAuth() {
    if (firebaseAuthPromise) return firebaseAuthPromise;
    firebaseAuthPromise = (async () => {
      const [{ initializeApp }, authModule] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const auth = authModule.getAuth(app);
      return { auth, authModule };
    })();
    return firebaseAuthPromise;
  }

  function profileFromFirebaseUser(user) {
    return {
      userId: user.uid,
      username: user.displayName || (user.email ? user.email.split("@")[0] : "ผู้เล่น"),
      email: user.email || null,
      photoURL: user.photoURL || null,
      provider: "google",
    };
  }

  function applyProfile(profile) {
    saveCachedProfile(profile);
    window.gameAuth.profile = profile;
    updateHeaderUI(profile);
  }

  async function signInWithGoogle() {
    if (!GOOGLE_LOGIN_ENABLED) {
      setStatus("ระบบล็อกอินด้วย Google ยังไม่เปิดใช้งานตอนนี้ เร็วๆ นี้จะเปิดให้ใช้ครับ 🙏", false);
      return;
    }
    const loginBtn = byId("googleLoginBtn");
    if (loginBtn) loginBtn.disabled = true;
    setStatus("กำลังพาไปยัง Google...");
    try {
      const { auth, authModule } = await loadFirebaseAuth();
      const provider = new authModule.GoogleAuthProvider();
      const result = await authModule.signInWithPopup(auth, provider);
      applyProfile(profileFromFirebaseUser(result.user));
      setStatus("เข้าสู่ระบบสำเร็จ ✅");

      // TODO(future backend/Firestore): ตรงนี้คือจุดที่จะ sync ข้อมูลเซฟ
      // (localStorage: gameData, tournamentData) ขึ้น server/Firestore
      // จริงๆ เมื่อมี backend พร้อมใช้งาน — ตอนนี้ยังเก็บแค่ในเครื่องผู้เล่น
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setStatus(error && error.message ? error.message : "เข้าสู่ระบบด้วย Google ไม่สำเร็จ", true);
    } finally {
      if (loginBtn) loginBtn.disabled = false;
    }
  }

  async function signOutUser() {
    try {
      if (GOOGLE_LOGIN_ENABLED && firebaseAuthPromise) {
        const { auth, authModule } = await loadFirebaseAuth();
        await authModule.signOut(auth);
      }
    } catch (error) {
      console.warn("ออกจากระบบ Google ไม่สำเร็จ:", error.message);
    }
    applyProfile(null);
    setStatus("ออกจากระบบแล้ว");
  }

  function updateHeaderUI(profile) {
    const badge = byId("playerNameBadge");
    const loginBtn = byId("googleLoginBtn");
    const logoutBtn = byId("logoutBtn");
    if (profile) {
      if (badge) badge.textContent = profile.username;
      if (loginBtn) loginBtn.hidden = true;
      if (logoutBtn) logoutBtn.hidden = false;
    } else {
      if (badge) badge.textContent = "ผู้เล่น (Guest)";
      if (loginBtn) loginBtn.hidden = false;
      if (logoutBtn) logoutBtn.hidden = true;
    }
  }

  function bindHeaderButtons() {
    const loginBtn = byId("googleLoginBtn");
    if (loginBtn && !loginBtn.dataset.bound) {
      loginBtn.dataset.bound = "true";
      loginBtn.addEventListener("click", signInWithGoogle);
    }
    const logoutBtn = byId("logoutBtn");
    if (logoutBtn && !logoutBtn.dataset.bound) {
      logoutBtn.dataset.bound = "true";
      logoutBtn.addEventListener("click", signOutUser);
    }
  }

  async function startGame() {
    const module = await import("./scriptfishing.js");
    window.startFishing = module.startFishing;
    window.tryCatchFish = module.tryCatchFish;
    window.changeLocation = module.changeLocation;
    window.openProfile = module.openProfile;
    window.closeProfile = module.closeProfile;
    window.dispatchEvent(new Event("fishing-auth-ready"));
  }

  function boot() {
    const cachedProfile = loadCachedProfile();

    // ตั้งค่า window.gameAuth ให้พร้อมใช้งานเสมอ (guest หรือล็อกอินแล้วก็ได้)
    // syncGameState / syncTournament ตอนนี้เป็นแค่ placeholder เผื่อไว้
    // สำหรับต่อกับ backend/Firestore ในอนาคต โดยไม่ต้องแก้โค้ดเกมส่วนอื่น
    window.gameAuth = {
      profile: cachedProfile,
      isGoogleLoginEnabled: GOOGLE_LOGIN_ENABLED,
      signInWithGoogle,
      signOut: signOutUser,
      syncGameState(_state) {
        // TODO(future backend/Firestore): ส่ง _state ขึ้นเซิร์ฟเวอร์ตรงนี้
      },
      syncTournament(_data) {
        // TODO(future backend/Firestore): ส่ง _data ขึ้นเซิร์ฟเวอร์ตรงนี้
      },
    };

    bindHeaderButtons();
    updateHeaderUI(cachedProfile);

    // เกมเล่นได้ทันทีไม่บังคับล็อกอิน
    if (byId("gameShell")) {
      startGame();
    } else {
      window.dispatchEvent(new Event("fishing-auth-ready"));
    }

    // ถ้าเปิดใช้ Google Login แล้ว ให้เช็คสถานะล็อกอินจริงจาก Firebase เงียบๆ
    // เผื่อผู้เล่นเคยล็อกอินไว้ (auto sign-in) โดยไม่กระทบการเล่นเกมตอนนี้
    if (GOOGLE_LOGIN_ENABLED) {
      loadFirebaseAuth()
        .then(({ auth, authModule }) => {
          authModule.onAuthStateChanged(auth, (user) => {
            if (user) {
              applyProfile(profileFromFirebaseUser(user));
            } else if (window.gameAuth.profile && window.gameAuth.profile.provider === "google") {
              applyProfile(null);
            }
          });
        })
        .catch((error) => console.warn("โหลด Firebase ไม่สำเร็จ:", error));
    }
  }

  boot();
})();
