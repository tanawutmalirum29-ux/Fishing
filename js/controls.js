// All visible selection menus are Cast Club HTML/CSS, never the operating
// system's native select picker. The original <select> remains as a hidden
// model so filters, accessibility labels, existing events and saves stay intact.
import { esc, icon, rarityLabel } from "./art.js";
import { choicePreview } from "./choice-art.js";
import { horizontalList } from "./horizontal-list.js";

const enhanced = new WeakMap();
let serial = 0;
let installed = false;
let activeMenu = null;

const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

function nameOf(select) {
  const label = select.closest("label");
  const labelText = label && [...label.childNodes]
    .filter(node => node.nodeType === Node.TEXT_NODE)
    .map(node => node.textContent.trim()).join(" ").trim();
  return select.getAttribute("aria-label") || labelText || "เลือกตัวเลือก";
}

function sync(state) {
  if (!state.select.isConnected) return;
  const item = state.select.selectedOptions[0];
  const label = item?.textContent?.trim() || "เลือก...";
  if (state.value.textContent !== label) {
    if (item?.dataset.rarity) state.value.innerHTML = rarityLabel(item.dataset.rarity);
    else state.value.textContent = label;
  }
  state.trigger.disabled = state.select.disabled || !state.select.options.length;
  if (activeMenu?.state === state && state.trigger.disabled) closeStyledSelect();
}

// Programmatic updates to <select>.value do not fire "change"; screens can
// refresh the painted label explicitly without synthesizing user actions.
export function syncStyledSelect(select) {
  const state = enhanced.get(select);
  if (state) sync(state);
}

function enhance(select) {
  if (enhanced.has(select) || select.dataset.clubNative === "true") return;
  // Labels around a custom button can activate a hidden native <select>.
  // Convert only select-containing labels into visually identical wrappers.
  const name = nameOf(select);
  if (select.parentElement?.tagName === "LABEL") {
    const label = select.parentElement;
    const box = document.createElement("div");
    for (const attr of label.attributes) box.setAttribute(attr.name, attr.value);
    while (label.firstChild) box.append(label.firstChild);
    label.replaceWith(box);
  }

  const wrapper = document.createElement("span");
  wrapper.className = "club-select";
  select.before(wrapper);
  wrapper.append(select);

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "club-select-trigger";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", name);
  const value = document.createElement("span");
  value.className = "club-select-value";
  trigger.append(value);
  wrapper.append(trigger);

  select.dataset.clubNative = "true";
  select.classList.add("club-select-native");
  select.setAttribute("aria-hidden", "true");
  select.tabIndex = -1;
  const state = { select, wrapper, trigger, value, name, id: ++serial };
  enhanced.set(select, state);
  select.addEventListener("change", () => sync(state));
  trigger.addEventListener("click", () => {
    if (activeMenu?.state === state) closeStyledSelect();
    else openStyledSelect(state);
  });
  sync(state);
}

function scan(node) {
  if (!(node instanceof Element) && node !== document) return;
  if (node instanceof HTMLSelectElement) enhance(node);
  node.querySelectorAll?.("select:not([data-club-native])").forEach(enhance);
}

function highlight(index) {
  const { entries, grid } = activeMenu;
  const next = clamp(index, 0, entries.length - 1);
  entries[activeMenu.index].classList.remove("is-active");
  activeMenu.index = next;
  entries[next].classList.add("is-active");
  grid.setAttribute("aria-activedescendant", entries[next].id);
  // Move only the card rail, keeping the fitting room and page stationary.
  const r = entries[next].getBoundingClientRect(), bounds = grid.getBoundingClientRect();
  if (r.left < bounds.left) grid.scrollLeft += r.left - bounds.left;
  else if (r.right > bounds.right) grid.scrollLeft += r.right - bounds.right;
}

function chooseActive() {
  if (!activeMenu) return;
  const { state, entries, index } = activeMenu;
  const option = entries[index];
  if (!option || option.getAttribute("aria-disabled") === "true") return;
  const value = option.dataset.value;
  if (state.select.value !== value) {
    state.select.value = value;
    state.select.dispatchEvent(new Event("input", { bubbles: true }));
    state.select.dispatchEvent(new Event("change", { bubbles: true }));
  }
  closeStyledSelect();
}

export function closeStyledSelect() {
  if (!activeMenu) return;
  const { menu, state, list, observer } = activeMenu;
  activeMenu = null;
  observer.disconnect();
  list.dispose();
  menu.close();
  menu.remove();
  state.wrapper.classList.remove("is-open");
  state.trigger.setAttribute("aria-expanded", "false");
  state.trigger.removeAttribute("aria-controls");
  if (state.trigger.isConnected) state.trigger.focus({ preventScroll: true });
}

function openStyledSelect(state) {
  closeStyledSelect();
  if (!state.trigger.isConnected || state.select.disabled) return;
  const options = [...state.select.options].filter(o => !o.hidden);
  if (!options.length) return;
  const menu = document.createElement("dialog");
  menu.className = "club-select-menu";
  menu.id = "club-options-" + state.id;
  menu.dataset.size = options.length <= 4 ? "small" : options.length <= 8 ? "medium" : "large";
  menu.setAttribute("aria-labelledby", menu.id + "-title");
  const title = state.name.replace(/^ทดลอง/, "เลือก");
  menu.innerHTML = `<div class="choice-heading">
    <h2 id="${menu.id}-title">${esc(title)}</h2>
    <button type="button" data-prev aria-label="ก่อนหน้า">${icon("chevron-left")}</button>
    <button type="button" data-next aria-label="ถัดไป">${icon("chevron-right")}</button>
    <button type="button" data-dismiss aria-label="ปิดตัวเลือก">${icon("x-lg")}</button>
  </div><div class="choice-grid horizontal-grid" role="listbox" tabindex="0" autofocus
             aria-labelledby="${menu.id}-title"></div>`;
  const grid = menu.querySelector(".choice-grid");
  const entries = options.map((option, index) => {
    const row = document.createElement("div");
    row.className = "club-select-option";
    row.id = menu.id + "-" + index;
    const label = option.textContent.trim();
    row.setAttribute("role", "option");
    row.setAttribute("aria-label", label);
    row.setAttribute("aria-selected", String(option.selected));
    row.setAttribute("aria-disabled", String(option.disabled));
    row.dataset.value = option.value;
    row.innerHTML = choicePreview(state.select, option.value);
    const name = document.createElement("strong");
    if (option.dataset.rarity) name.innerHTML = rarityLabel(option.dataset.rarity);
    else name.textContent = label;
    row.firstElementChild.after(name);
    const note = row.querySelector("small");
    if (note) row.setAttribute("aria-description", note.textContent);
    row.addEventListener("click", () => {
      if (option.disabled || activeMenu?.state !== state) return;
      activeMenu.index = index;
      chooseActive();
    });
    return row;
  });
  const index = Math.max(0, options.findIndex(o => o.selected && !o.disabled));
  const prev = menu.querySelector("[data-prev]"), next = menu.querySelector("[data-next]");
  function arrows() {
    const end = grid.scrollWidth - grid.clientWidth;
    prev.hidden = next.hidden = end < 2;
    prev.disabled = grid.scrollLeft < 1;
    next.disabled = grid.scrollLeft >= end - 1;
  }
  const list = horizontalList(grid, cards => grid.replaceChildren(...cards), {
    singlePage: () => options.length <= 4, initialIndex: index
  });
  const observer = new ResizeObserver(() => { list.refresh(); arrows(); });
  activeMenu = { menu, state, entries, grid, list, observer, index };
  state.wrapper.classList.add("is-open");
  state.trigger.setAttribute("aria-expanded", "true");
  state.trigger.setAttribute("aria-controls", menu.id);
  (state.trigger.closest("dialog[open]") || document.body).append(menu);
  menu.showModal();
  list.update(entries);
  highlight(index);
  arrows();
  observer.observe(grid);
  grid.addEventListener("scroll", arrows, { passive:true });
  const turn = direction => {
    const gap = parseFloat(getComputedStyle(grid).columnGap);
    grid.scrollLeft += direction * (grid.clientWidth + gap);
  };
  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  menu.querySelector("[data-dismiss]").onclick = closeStyledSelect;
  menu.addEventListener("cancel", event => {
    event.preventDefault();
    closeStyledSelect();
  });
  menu.addEventListener("click", event => {
    if (event.target !== menu) return;
    const r = menu.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
      closeStyledSelect();
  });
  grid.addEventListener("keydown", onKeyDown, true);
}

function onKeyDown(event) {
  const { index, entries, grid } = activeMenu;
  const rows = Number(grid.style.getPropertyValue("--rows")) || 1;
  const moves = { ArrowLeft:index-rows, ArrowRight:index+rows, ArrowUp:index-1,
    ArrowDown:index+1, Home:0, End:entries.length-1 };
  const choose = event.key === "Enter" || event.key === " ";
  if (!choose && !Object.hasOwn(moves, event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (choose) chooseActive();
  else highlight(moves[event.key]);
}

export function installStyledControls() {
  if (installed) return;
  installed = true;
  scan(document);
  const observer = new MutationObserver(records => {
    const changed = new Set();
    for (const record of records) {
      const parentSelect = record.target instanceof HTMLSelectElement
        ? record.target : record.target.parentElement?.closest("select");
      if (parentSelect && enhanced.has(parentSelect)) changed.add(parentSelect);
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) scan(node);
      }
    }
    for (const select of changed) {
      if (activeMenu?.state.select === select) closeStyledSelect();
      sync(enhanced.get(select));
    }
  });
  observer.observe(document.documentElement, { subtree: true, childList: true });
  document.addEventListener("club-route", closeStyledSelect);
  document.addEventListener("club-panel-close", closeStyledSelect);
}
