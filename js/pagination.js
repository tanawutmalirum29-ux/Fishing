import { icon, num } from "./art.js";
import { sound } from "./audio.js";

// Capacity comes from the actual space left after navigation, headings and filters.
export function paginate(grid, nav, paint, initial = 0) {
  nav.innerHTML = `<span class="range" data-range></span><div class="page-controls">
    <button type="button" data-prev aria-label="หน้าก่อน">${icon("chevron-left")}</button>
    <output data-page aria-live="polite"></output>
    <button type="button" data-next aria-label="หน้าถัดไป">${icon("chevron-right")}</button></div>`;
  const previous = nav.querySelector("[data-prev]");
  const next = nav.querySelector("[data-next]");
  let items = [], first = Math.max(0,initial), capacity = 1, lastWidth = -1, lastHeight = -1;

  function render() {
    const style = getComputedStyle(grid);
    const gap = parseFloat(style.gap) || 0;
    const columns = Math.max(1, Math.min(Number(style.getPropertyValue("--max-cols")) || 8,
      Math.floor((grid.clientWidth + gap) / (parseFloat(style.getPropertyValue("--tile-width")) + gap))));
    const rows = Math.max(1, Math.min(6,
      Math.floor((grid.clientHeight + gap) / (parseFloat(style.getPropertyValue("--tile-height")) + gap))));
    capacity = rows * columns;
    const pages = Math.max(1, Math.ceil(items.length / capacity));
    const index = Math.min(pages - 1, Math.floor(first / capacity));
    first = index * capacity;
    const end = Math.min(items.length, first + capacity);
    grid.style.setProperty("--cols", columns);
    grid.style.setProperty("--rows", rows);
    const cellHeight = (grid.clientHeight + gap) / rows - gap;
    grid.dataset.density = cellHeight < 108 ? "slim" : cellHeight < 174 ? "compact" : "full";
    paint(items.slice(first, end), first);
    previous.disabled = index === 0;
    next.disabled = index === pages - 1;
    nav.querySelector("[data-page]").textContent = `หน้า ${num(index + 1)} / ${num(pages)}`;
    nav.querySelector("[data-range]").textContent = items.length ? `${num(first + 1)}–${num(end)} จาก ${num(items.length)}` : "0 รายการ";
    lastWidth = grid.clientWidth;
    lastHeight = grid.clientHeight;
  }
  function turn(step) {
    first = Math.max(0, first + step * capacity);
    sound("page");
    render();
  }
  previous.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  const observer = new ResizeObserver(() => {
    if (grid.clientWidth !== lastWidth || grid.clientHeight !== lastHeight) render();
  });
  observer.observe(grid);
  return {
    get first() { return first; },
    dispose() { observer.disconnect(); },
    update(nextItems, reset = false) {
      items = nextItems;
      if (reset) first = 0;
      render();
    }
  };
}
