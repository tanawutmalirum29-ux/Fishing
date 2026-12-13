// One document, one header and one audio graph for every Cast Club screen.
// Screen markup is bundled into index.html; only the active view is mounted,
// preventing duplicate IDs while preserving filters and in-progress fishing.
import { canReloadGame, fishingLocked } from "../game.js";
import { startAutoUpdate } from "./auto-update.js";
import { collection } from "./collection.js";
import { initShop } from "./shop.js";
import { initBag } from "./bag.js";
import { initTournament } from "../tournament.js";
import { initUI, closePanel, setActivePage, showWelcome, toast } from "./ui.js";
import { saveReady, saveWritesPending } from "./save.js";

initUI();
await saveReady;

const gameScreen = document.getElementById("gameScreen");
const dialog = document.getElementById("clubDialog");
const validPages = new Set(["game", "shop", "bag", "storage", "museum", "tournament"]);
const screens = new Map([["game", gameScreen]]);
const initialized = new Set(["game"]);
const controllers = new Map();
let routeSequence = 0;
let active = "game";
let activeScreen = gameScreen;

function routeName() {
  const requested = location.hash.slice(1).toLowerCase();
  if (["shop/rod", "shop/lure", "shop/mod", "shop/bait", "shop/boost"].includes(requested)) return "shop";
  return validPages.has(requested) ? requested : "game";
}
function openRoute() {
  const locked = fishingLocked();
  const next = locked ? "game" : routeName();
  // Guard the router itself: hash changes, history navigation, and a bite
  // while browsing must all return to the live dock, not pause the fight.
  if (locked) {
    if (location.hash !== "#game") history.replaceState(history.state, "", "#game");
    if (dialog.open) closePanel();
  }
  if (next === active && document.body.dataset.page === next) {
    setActivePage(next);
    requestAnimationFrame(() => controllers.get(next)?.activate?.());
    return;
  }
  const previous = active;
  if (dialog.open) closePanel();

  // Keep the fishing screen alive (including the active catch) in the DOM,
  // but remove inactive collection/tournament views to avoid ID collisions.
  if (activeScreen !== gameScreen) activeScreen.remove();
  gameScreen.hidden = next !== "game";

  let screen = screens.get(next);
  if (!screen) {
    const template = document.getElementById("screen-" + next);
    screen = template.content.firstElementChild.cloneNode(true);
    screens.set(next, screen);
  }
  if (next !== "game") document.body.insertBefore(screen, dialog);
  active = next;
  activeScreen = screen;
  document.body.dataset.page = next;
  setActivePage(next);

  // Re-attachment happens without a reload, but measured grid sizes can be
  // zero until the view is actually in the layout. Recompute after the route
  // becomes visible and after any asynchronous first-time initializer.
  const sequence = ++routeSequence;
  function activate() {
    if (active === next && sequence === routeSequence) {
      controllers.get(next)?.activate?.();
    }
  }
  if (!initialized.has(next)) {
    initialized.add(next);
    if (next === "storage" || next === "museum") {
      collection(next === "museum", screen).then(controller => {
        controllers.set(next, controller);
        requestAnimationFrame(activate);
      }).catch(error => {
        initialized.delete(next);
        console.error("Failed to initialize collection view:", error);
      });
    } else if (next === "shop") {
      controllers.set(next, initShop(screen));
    } else if (next === "bag") {
      controllers.set(next, initBag(screen));
    } else if (next === "tournament") {
      controllers.set(next, initTournament(screen));
    }
  }
  requestAnimationFrame(activate);
  document.dispatchEvent(new CustomEvent("club-route", { detail: { page: next, previous } }));
  window.scrollTo(0, 0);
}
document.addEventListener("club-fishing-lock", openRoute);
window.addEventListener("hashchange", openRoute);
window.addEventListener("pageshow", openRoute);
document.addEventListener("visibilitychange", () => {
  // iPad Safari can discard computed layout while a tab is in the background.
  if (!document.hidden) requestAnimationFrame(() => controllers.get(active)?.activate?.());
});
openRoute();
showWelcome();
startAutoUpdate({ canReload: () => canReloadGame() && !saveWritesPending() && !dialog.open && !document.querySelector('.club-select-menu[open]'), notify: toast });
