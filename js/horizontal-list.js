// A native, clipped horizontal list with adaptive columns. Only this region
// scrolls; dialogs continue to use the independent pagination controller.
export function horizontalList(grid, paint, { singlePage = () => false } = {}) {
  let items = [], position = 0, rows = 1, step = 0, width = 0, height = 0;
  let dirty = true, queued = false, resetPending = false;
  let drag = null, suppressClick = false;
  const measurable = () => grid.isConnected && grid.clientWidth > 0 && grid.clientHeight > 0;
  const positive = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;

  function setPosition(value) {
    grid.scrollLeft = Math.max(0, Math.min(value, grid.scrollWidth - grid.clientWidth));
    position = grid.scrollLeft;
  }

  function render() {
    if (!measurable()) { dirty = true; return; }
    const w = grid.clientWidth, h = grid.clientHeight;
    const style = getComputedStyle(grid);
    const gap = Math.max(0, parseFloat(style.columnGap) || 0);
    const tileWidth = positive(parseFloat(style.getPropertyValue("--tile-width")), 170);
    const tileHeight = positive(parseFloat(style.getPropertyValue("--tile-height")), 180);
    const maxColumns = Math.max(1, Math.floor(positive(Number(style.getPropertyValue("--max-cols")), 8)));
    let columns = Math.max(1, Math.min(maxColumns, Math.floor((w + gap) / (tileWidth + gap))));
    let nextRows = Math.max(1, Math.min(6, Math.floor((h + gap) / (tileHeight + gap))));
    const fixed = singlePage();
    // There are four consumable packs. Use two-by-two in portrait and four
    // across when landscape/desktop space allows, even at small heights.
    if (fixed) {
      columns = w >= 660 || (w >= 480 && h < 245) ? 4 : 2;
      columns = Math.min(columns, Math.max(1, items.length));
      nextRows = Math.max(1, Math.ceil(items.length / columns));
    }
    const nextCell = Math.max(1, (w - gap * (columns - 1)) / columns);
    const nextStep = nextCell + gap;
    const anchor = step ? position / step * rows : 0;
    const geometryChanged = width !== w || height !== h || rows !== nextRows || Math.abs(nextStep - step) > 0.1;
    const desired = resetPending || fixed ? 0 : geometryChanged ? anchor / nextRows * nextStep : position;
    grid.dataset.singlePage = String(fixed);
    grid.style.setProperty("--cols", columns);
    grid.style.setProperty("--rows", nextRows);
    grid.style.setProperty("--rail-cell", nextCell + "px");
    const cellHeight = (h + gap) / nextRows - gap;
    grid.dataset.density = cellHeight < 108 ? "slim" : cellHeight < 174 ? "compact" : "full";
    if (dirty) paint(items);
    width = w; height = h; rows = nextRows; step = nextStep;
    dirty = false; resetPending = false;
    setPosition(desired);
    grid.scrollTop = 0;
  }

  function queueRender() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!measurable()) return;
      if (dirty || grid.clientWidth !== width || grid.clientHeight !== height) render();
    });
  }

  grid.addEventListener("scroll", () => {
    if (!measurable()) return;
    position = grid.scrollLeft;
    if (grid.scrollTop) grid.scrollTop = 0;
  }, { passive: true });
  const canScroll = () => grid.scrollWidth > grid.clientWidth + 1 && !singlePage();
  // A horizontal trackpad gesture stays horizontal; a conventional wheel
  // can also traverse the list. Do not hijack pinch-to-zoom.
  grid.addEventListener("wheel", event => {
    if (event.ctrlKey || !canScroll()) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? grid.clientWidth : 1;
    setPosition(grid.scrollLeft + delta * unit);
  }, { passive: false });
  grid.addEventListener("keydown", event => {
    if (event.target !== grid || !canScroll()) return;
    const movement = { ArrowLeft: -step, ArrowRight: step, PageUp: -grid.clientWidth,
      PageDown: grid.clientWidth, Home: -Infinity, End: Infinity }[event.key];
    if (movement === undefined) return;
    event.preventDefault();
    setPosition(grid.scrollLeft + movement);
  });
  // Touch uses the browser's native horizontal momentum. Mouse dragging
  // starts only after a threshold and must never buy, sell or open a card.
  grid.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType !== "mouse" || event.button !== 0 || !canScroll()) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: grid.scrollLeft, active: false };
  }, true);
  window.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!(event.buttons & 1)) { finish(event); return; }
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 7) return;
      drag.active = true;
      suppressClick = true;
      grid.dataset.dragging = "true";
      grid.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    setPosition(drag.left - dx);
  }, { passive: false });
  function finish(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (grid.hasPointerCapture(drag.id)) grid.releasePointerCapture(drag.id);
    drag = null;
    delete grid.dataset.dragging;
  }
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  grid.addEventListener("lostpointercapture", finish);
  grid.addEventListener("dragstart", event => event.preventDefault());
  grid.addEventListener("click", event => {
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  const observer = new ResizeObserver(queueRender);
  observer.observe(grid);
  return {
    update(nextItems, reset = false) {
      items = Array.isArray(nextItems) ? nextItems : [];
      dirty = true;
      resetPending ||= reset;
      render();
    },
    refresh() { render(); }
  };
}
