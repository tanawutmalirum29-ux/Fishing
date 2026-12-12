// Only deployed builds have a content-derived ID. Local source/dev servers
// have the marker "dev" and should never reload because of another build.
const validVersion = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const UPDATE_INTERVAL = 30000;
export const QUIET_TIME = 1800;
export const RETRY_DELAY = 60000;
export function createUpdateChecker({
  current, fetchVersion, canReload, reload, notify = () => {}, now = Date.now,
  lastAttempt = () => 0, recordAttempt = () => {}
}) {
  let checking = false, pending = null, announced = null, reloading = false;
  async function check() {
    if (!validVersion(current) || checking || reloading) return;
    checking = true;
    try {
      const version = await fetchVersion();
      if (!validVersion(version)) return;
      pending = version === current ? null : version;
      if (pending && announced !== pending) {
        announced = pending;
        notify("มีเกมเวอร์ชันใหม่ · จะอัปเดตอัตโนมัติเมื่อพร้อม");
      }
    } catch { /* offline or an incomplete deploy: keep playing */ }
    finally { checking = false; }
  }
  function apply() {
    if (checking || reloading || !pending || !canReload()) return false;
    const previous = lastAttempt(current, pending);
    if (previous > 0 && now() - previous < RETRY_DELAY) return false;
    const version = pending;
    // Persist the attempt before navigating; a stale CDN response must not
    // cause a rapid reload loop. A newer version is a different attempt.
    recordAttempt(current, version, now());
    reloading = true;
    reload(version);
    return true;
  }
  return {check, apply, get pending() { return pending; }};
}
export function startAutoUpdate({canReload, notify}) {
  const current = document.querySelector('meta[name="game-build"]')?.content;
  if (!validVersion(current)) return;
  let lastInput = performance.now();
  let pressed = false;
  const activity = () => { lastInput = performance.now(); };
  document.addEventListener("pointerdown", () => { pressed = true; activity(); }, true);
  for (const event of ["pointerup","pointercancel"]) window.addEventListener(event, () => { pressed = false; activity(); }, true);
  for (const event of ["keydown","input","click"]) document.addEventListener(event, activity, true);
  window.addEventListener("blur", () => { pressed = false; activity(); });
  const attemptKey = "club.updateAttempt";
  let memoryAttempt = null;
  const checker = createUpdateChecker({
    current, notify,
    fetchVersion: async () => {
      const response = await fetch(new URL("./version.json", location.href), {
        cache: "no-store", signal: AbortSignal.timeout(5000)
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
      return (await response.json()).version;
    },
    canReload: () => !document.hidden && !pressed && navigator.onLine !== false &&
      performance.now() - lastInput >= QUIET_TIME && canReload() &&
      !document.activeElement?.matches("input,textarea,select,[contenteditable=true]"),
    lastAttempt: (from,to) => {
      let previous = memoryAttempt;
      try { previous = JSON.parse(sessionStorage.getItem(attemptKey)) || previous; } catch {}
      return previous?.from === from && previous?.to === to ? previous.at : 0;
    },
    recordAttempt: (from,to,at) => {
      memoryAttempt = {from,to,at};
      try { sessionStorage.setItem(attemptKey, JSON.stringify(memoryAttempt)); } catch {}
    },
    reload: version => {
      // Preserve the selected SPA tab/hash and localStorage. The versioned
      // document URL bypasses a stale cached shell without adding history.
      const url = new URL(location.href);
      url.searchParams.set("build", version);
      location.replace(url.href);
    }
  });
  let lastCheck = -Infinity;
  function check(force = false) {
    if (document.hidden || navigator.onLine === false) return;
    if (!force && performance.now() - lastCheck < UPDATE_INTERVAL) return;
    lastCheck = performance.now();
    void checker.check().then(() => checker.apply());
  }
  setInterval(() => { check(); checker.apply(); }, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { activity(); check(true); }
  });
  for (const event of ["focus","online","pageshow"]) window.addEventListener(event, () => { activity(); check(true); });
  check(true);
}
