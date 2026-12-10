import { icon, num } from "./art.js";
import { sound } from "./audio.js";

// Lists may be detached and reinserted by SPA navigation. Never calculate a
// pagination capacity from an unmeasurable/hidden grid: NaN causes slice() to
// return [] while the summary continues to show existing fish or quests.
export function paginate(grid, nav, paint, initial = 0) {
  nav.innerHTML = `<span class="range" data-range></span><div class="page-controls">
    <button type="button" data-prev aria-label="หน้าก่อน">${icon("chevron-left")}</button>
    <output data-page aria-live="polite"></output>
    <button type="button" data-next aria-label="หน้าถัดไป">${icon("chevron-right")}</button></div>`;
  const previous = nav.querySelector("[data-prev]");
  const next = nav.querySelector("[data-next]");
  let items = [], first = Math.max(0, initial), capacity = 1;
  let lastWidth = -1, lastHeight = -1, dirty = true, queued = false;

  const measurable = () => grid.isConnected && grid.getClientRects().length > 0
    && grid.clientWidth > 0 && grid.clientHeight > 0;
  const positive = (n, fallback) => Number.isFinite(n) && n > 0 ? n : fallback;

  function render() {
    if (!measurable()) {
      dirty = true;
      return;
    }
    const style = getComputedStyle(grid);
    const gap = Math.max(0, parseFloat(style.gap) || 0);
    const width = grid.clientWidth, height = grid.clientHeight;
    const tileWidth = positive(parseFloat(style.getPropertyValue("--tile-width")), 170);
    const tileHeight = positive(parseFloat(style.getPropertyValue("--tile-height")), 180);
    const maxColumns = Math.max(1, Math.floor(positive(Number(style.getPropertyValue("--max-cols")), 8)));
    const columns = Math.max(1, Math.min(maxColumns, Math.floor((width + gap) / (tileWidth + gap))));
    const rows = Math.max(1, Math.min(6, Math.floor((height + gap) / (tileHeight + gap))));
    capacity = Math.max(1, rows * columns);
    const pages = Math.max(1, Math.ceil(items.length / capacity));
    const current = Math.min(pages - 1,
      Math.max(0, Math.floor((Number.isFinite(first) ? first : 0) / capacity)));
    first = current * capacity;
    const end = Math.min(items.length, first + capacity);
    grid.style.setProperty("--cols", columns);
    grid.style.setProperty("--rows", rows);
    const cellHeight = (height + gap) / rows - gap;
    grid.dataset.density = cellHeight < 108 ? "slim" : cellHeight < 174 ? "compact" : "full";
    paint(items.slice(first, end), first);
    previous.disabled = current === 0;
    next.disabled = current === pages - 1;
    nav.querySelector("[data-page]").textContent = `หน้า ${num(current + 1)} / ${num(pages)}`;
    nav.querySelector("[data-range]").textContent = items.length
      ? `${num(first + 1)}–${num(end)} จาก ${num(items.length)}` : "0 รายการ";
    lastWidth = width;
    lastHeight = height;
    dirty = false;
  }
  function queueRender() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  }
  function turn(step) {
    first = Math.max(0, first + step * capacity);
    sound("page");
    render();
  }
  previous.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  const observer = new ResizeObserver(() => {
    if (!measurable()) {
      dirty = true;
      return;
    }
    if (dirty || grid.clientWidth !== lastWidth || grid.clientHeight !== lastHeight) {
      queueRender();
    }
  });
  observer.observe(grid);
  return {
    get first() { return first; },
    dispose() { observer.disconnect(); },
    // Called explicitly after a cached view has been reattached by the SPA.
    refresh() { render(); },
    update(nextItems, reset = false) {
      items = Array.isArray(nextItems) ? nextItems : [];
      if (reset) first = 0;
      render();
    }
  };
}
