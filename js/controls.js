// All visible selection menus are Cast Club HTML/CSS, never the operating
// system's native select picker. The original <select> remains as a hidden
// model so filters, accessibility labels, existing events and saves stay intact.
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
  state.value.textContent = item?.textContent?.trim() || "เลือก...";
  state.trigger.disabled = state.select.disabled || !state.select.options.length;
  if (activeMenu?.state === state) closeStyledSelect();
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
  trigger.setAttribute("aria-haspopup", "listbox");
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

function placeMenu(menu, state, dialog, count) {
  const r = state.trigger.getBoundingClientRect();
  const modal = dialog?.getBoundingClientRect();
  const visibleWidth = window.innerWidth;
  const visibleHeight = window.innerHeight;
  const leftEdge = Math.max(8, modal ? modal.left + 7 : 8);
  const rightEdge = Math.min(visibleWidth - 8, modal ? modal.right - 7 : visibleWidth - 8);
  const topEdge = Math.max(8, modal ? modal.top + 7 : 8);
  const bottomEdge = Math.min(visibleHeight - 8, modal ? modal.bottom - 7 : visibleHeight - 8);
  const width = Math.max(50, Math.min(Math.max(140, r.width), rightEdge - leftEdge));
  const left = clamp(r.left, leftEdge, Math.max(leftEdge, rightEdge - width));
  const desiredHeight = Math.min(320, count * 42 + 12);
  const spaceBelow = Math.max(0, bottomEdge - r.bottom - 5);
  const spaceAbove = Math.max(0, r.top - topEdge - 5);
  const below = spaceBelow >= Math.min(desiredHeight, 140) || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(48, Math.min(desiredHeight, below ? spaceBelow : spaceAbove));
  const top = below ? r.bottom + 5 : r.top - 5 - maxHeight;
  // Modal menus are within the dialog's top layer and cannot disappear behind
  // its backdrop. Outside a dialog, the menu is fixed in the viewport.
  menu.style.left = Math.round(left - (modal?.left || 0)) + "px";
  menu.style.top = Math.round(top - (modal?.top || 0)) + "px";
  menu.style.width = Math.round(width) + "px";
  menu.style.maxHeight = Math.round(maxHeight) + "px";
}

function highlight(index) {
  if (!activeMenu) return;
  const { entries, state } = activeMenu;
  const total = entries.length;
  if (!total) return;
  const next = clamp(index, 0, total - 1);
  activeMenu.index = next;
  for (let i = 0; i < total; i++) {
    entries[i].classList.toggle("is-active", next === i);
    entries[i].setAttribute("aria-selected",
      String(entries[i].dataset.value === state.select.value));
  }
  state.trigger.setAttribute("aria-activedescendant", entries[next].id);
  entries[next].scrollIntoView({ block: "nearest" });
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
  state.trigger.focus({ preventScroll: true });
}

export function closeStyledSelect() {
  if (!activeMenu) return;
  const { menu, state } = activeMenu;
  menu.remove();
  state.wrapper.classList.remove("is-open");
  state.trigger.setAttribute("aria-expanded", "false");
  state.trigger.removeAttribute("aria-controls");
  state.trigger.removeAttribute("aria-activedescendant");
  activeMenu = null;
}

function openStyledSelect(state) {
  closeStyledSelect();
  if (!state.trigger.isConnected || state.select.disabled) return;
  const options = [...state.select.options].filter(o => !o.hidden);
  if (!options.length) return;
  const dialog = state.trigger.closest("dialog[open]");
  const menu = document.createElement("div");
  menu.className = "club-select-menu";
  menu.id = "club-options-" + state.id;
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", state.name);
  const entries = options.map((option, index) => {
    const row = document.createElement("div");
    row.className = "club-select-option";
    row.id = menu.id + "-" + index;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", String(option.selected));
    row.setAttribute("aria-disabled", String(option.disabled));
    row.dataset.value = option.value;
    row.textContent = option.textContent.trim();
    row.addEventListener("pointerdown", e => e.preventDefault());
    row.addEventListener("click", e => {
      e.stopPropagation();
      if (option.disabled || !activeMenu || activeMenu.state !== state) return;
      activeMenu.index = index;
      chooseActive();
    });
    return row;
  });
  menu.append(...entries);
  (dialog || document.body).append(menu);
  activeMenu = { menu, state, dialog, entries, index: Math.max(0,
    options.findIndex(o => o.value === state.select.value && !o.disabled)) };
  state.wrapper.classList.add("is-open");
  state.trigger.setAttribute("aria-expanded", "true");
  state.trigger.setAttribute("aria-controls", menu.id);
  placeMenu(menu, state, dialog, entries.length);
  highlight(activeMenu.index);
}

function onKeyDown(e) {
  if (!activeMenu) return;
  const key = e.key;
  if (key === "Tab") { closeStyledSelect(); return; }
  if (key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    const trigger = activeMenu.state.trigger;
    closeStyledSelect();
    trigger.focus({ preventScroll: true });
    return;
  }
  if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) {
    e.preventDefault();
    e.stopPropagation();
    if (key === "Enter" || key === " ") chooseActive();
    else {
      const { index, entries } = activeMenu;
      const target = key === "Home" ? 0 : key === "End" ? entries.length - 1
        : clamp(index + (key === "ArrowDown" ? 1 : -1), 0, entries.length - 1);
      highlight(target);
    }
  }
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
    for (const select of changed) sync(enhanced.get(select));
  });
  observer.observe(document.documentElement, { subtree: true, childList: true });
  document.addEventListener("pointerdown", e => {
    if (activeMenu && !activeMenu.menu.contains(e.target)
      && !activeMenu.state.trigger.contains(e.target)) closeStyledSelect();
  }, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("resize", closeStyledSelect, { passive: true });
  document.addEventListener("club-route", closeStyledSelect);
  document.addEventListener("club-panel-close", closeStyledSelect);
}
