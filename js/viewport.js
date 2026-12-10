// iPad/iOS Safari can change its visible height when the address and tab bars move.
// Pin the game's single-screen canvas to the *visible* area, not the larger layout viewport.
const root = document.documentElement;
const viewport = window.visualViewport;
let lastHeight = 0;
let queued = false;

function measureViewport() {
  queued = false;
  // Do not shrink the game when a user intentionally pinch-zooms the page.
  const height = viewport && Math.abs(viewport.scale - 1) < 0.02
    ? viewport.height : window.innerHeight;
  if (Number.isFinite(height) && height > 0 && Math.abs(height - lastHeight) > 0.5) {
    root.style.setProperty("--app-viewport-height", `${height}px`);
    lastHeight = height;
  }
}
function scheduleViewportMeasure() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(measureViewport);
  }
}

// The CSS 100dvh fallback works before modules initialize and on older browsers.
measureViewport();
window.addEventListener("resize", scheduleViewportMeasure, { passive: true });
window.addEventListener("orientationchange", scheduleViewportMeasure, { passive: true });
window.addEventListener("pageshow", scheduleViewportMeasure);
viewport?.addEventListener("resize", scheduleViewportMeasure, { passive: true });
viewport?.addEventListener("scroll", scheduleViewportMeasure, { passive: true });
