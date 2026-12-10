// One document, one header and one audio graph for every Cast Club screen.
// Screen markup is bundled into index.html; only the active view is mounted,
// preventing duplicate IDs while preserving filters and in-progress fishing.
import "../game.js";
import { collection } from "./collection.js";
import { initTournament } from "../tournament.js";
import { initUI, closePanel, setActivePage } from "./ui.js";
import { saveReady } from "./save.js";

initUI();
await saveReady;

const gameScreen = document.getElementById("gameScreen");
const dialog = document.getElementById("clubDialog");
const validPages = new Set(["game", "storage", "museum", "tournament"]);
const screens = new Map([["game", gameScreen]]);
const initialized = new Set(["game"]);
let active = "game";
let activeScreen = gameScreen;

function routeName() {
  const requested = location.hash.slice(1).toLowerCase();
  return validPages.has(requested) ? requested : "game";
}
function openRoute() {
  const next = routeName();
  if (next === active && document.body.dataset.page === next) {
    setActivePage(next);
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

  // View controllers run exactly once and retain their page/filter state.
  if (!initialized.has(next)) {
    initialized.add(next);
    if (next === "storage" || next === "museum") {
      collection(next === "museum", screen).catch(error => {
        console.error("Failed to initialize collection view:", error);
      });
    } else if (next === "tournament") {
      initTournament(screen);
    }
  }
  document.dispatchEvent(new CustomEvent("club-route", { detail: { page: next, previous } }));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", openRoute);
window.addEventListener("pageshow", openRoute);
openRoute();
