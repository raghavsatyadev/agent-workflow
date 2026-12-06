const TIERS = ["easy", "medium", "hard"];
let state = null;
let catalog = null;

function initTheme() {
  const saved = localStorage.getItem("cd-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const mode = saved || (prefersDark ? "dark" : "light");
  document.documentElement.dataset.theme = mode;
  document.getElementById("themeBtn").textContent = mode === "dark" ? "Light mode" : "Dark mode";
}

document.getElementById("themeBtn").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("cd-theme", next);
  document.getElementById("themeBtn").textContent = next === "dark" ? "Light mode" : "Dark mode";
});

function setStatus(msg, kind = "") {
  const el = document.getElementById("status");
  el.className = kind;
  el.textContent = msg;
}

function updateFlowSummary() {
  if (!state) return;
  const iso = state.defaultIsolation === "worktree" ? "worktree" : "shared";
  document.getElementById("flowSummary").textContent =
    state.enabled ? `Opposite provider (${iso})` : "Disabled (same-family only)";
  document.getElementById("reviewSummary").textContent =
    state.councilReview ? "Lead + council review" : (state.autoReview ? "Lead inspects diff" : "Manual review");
}

function markDirty() {
  setStatus("Unsaved changes");
  updateFlowSummary();
}

const OPTION_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "XHigh",
  max: "Max",
  ultrathink: "Ultrathink"
};

const CHEVRON_SVG = `<svg class="m3-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 7.75 10 12.25l4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK_SVG = `<svg class="m3-check" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5 8.2 14.2 15.5 6.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function closeAllMenus(except = null) {
  for (const el of document.querySelectorAll(".m3-select.open")) {
    if (el === except) continue;
    el.classList.remove("open");
    el.querySelector(".m3-select-btn")?.setAttribute("aria-expanded", "false");
  }
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".m3-select")) closeAllMenus();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllMenus();
});

function createM3Select({ ariaLabel, items, value, onChange }) {
  const wrap = document.createElement("div");
  wrap.className = "m3-select";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "m3-select-btn";
  btn.setAttribute("role", "combobox");
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-label", ariaLabel);

  const labelEl = document.createElement("span");
  labelEl.className = "m3-select-label";
  const currentItem = items.find((i) => i.value === value) || items[0];
  labelEl.textContent = currentItem.label;
  btn.append(labelEl);
  btn.insertAdjacentHTML("beforeend", CHEVRON_SVG);

  const menu = document.createElement("div");
  menu.className = "m3-menu";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", ariaLabel);

  for (const item of items) {
    const opt = document.createElement("button");
    opt.type = "button";
    opt.className = "m3-opt";
    opt.setAttribute("role", "option");
    opt.setAttribute("aria-selected", String(item.value === currentItem.value));
    opt.innerHTML = `<span>${item.label}</span>${CHECK_SVG}`;
    opt.addEventListener("click", () => {
      labelEl.textContent = item.label;
      for (const sibling of menu.querySelectorAll(".m3-opt")) {
        sibling.setAttribute("aria-selected", String(sibling === opt));
      }
      closeAllMenus();
      btn.focus();
      onChange(item.value);
    });
    menu.appendChild(opt);
  }

  btn.addEventListener("click", () => {
    const willOpen = !wrap.classList.contains("open");
    closeAllMenus(willOpen ? wrap : null);
    wrap.classList.toggle("open", willOpen);
    btn.setAttribute("aria-expanded", String(willOpen));
  });

  wrap.append(btn, menu);
  return wrap;
}

function buildRows(containerId, dirKey, providerKey) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";
  const meta = catalog[providerKey];

  const head = document.createElement("div");
  head.className = "tier-head";
  const optTitle = meta.optionKey === "thought_level" ? "Thinking" : "Effort";
  head.innerHTML = `<span>Tier</span><span>Model</span><span>${optTitle}</span>`;

  const list = document.createElement("div");
  list.className = "tier-list";

  for (const tier of TIERS) {
    const cur = state[dirKey][tier];
    const row = document.createElement("div");
    row.className = "tier-row";

    const badge = document.createElement("span");
    badge.className = "tier-badge";
    badge.textContent = tier;

    const modelSel = createM3Select({
      ariaLabel: `${dirKey} ${tier} model`,
      items: meta.models.map((m) => ({ value: m.id, label: m.label })),
      value: cur.model,
      onChange: (val) => {
        state[dirKey][tier].model = val;
        markDirty();
      }
    });

    const curVal = cur.options?.[meta.optionKey] || meta.optionValues[1];
    const optSel = createM3Select({
      ariaLabel: `${dirKey} ${tier} ${optTitle}`,
      items: meta.optionValues.map((v) => ({ value: v, label: OPTION_LABELS[v] || v })),
      value: curVal,
      onChange: (val) => {
        state[dirKey][tier].options = { [meta.optionKey]: val };
        markDirty();
      }
    });

    row.append(badge, modelSel, optSel);
    list.appendChild(row);
  }

  container.append(head, list);
}

function render() {
  for (const id of ["enabled", "autoReview", "councilReview", "skipUnitTests"]) {
    document.getElementById(id).checked = !!state[id];
  }
  for (const btn of document.querySelectorAll(".seg-btn")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.iso === (state.defaultIsolation || "shared")));
  }
  buildRows("fromAntigravityRows", "fromAntigravity", "claudeAgent");
  buildRows("fromClaudeRows", "fromClaude", "antigravity");
  updateFlowSummary();
}

for (const id of ["enabled", "autoReview", "councilReview", "skipUnitTests"]) {
  document.getElementById(id).addEventListener("change", (e) => {
    if (!state) return;
    state[id] = e.target.checked;
    markDirty();
  });
}

for (const btn of document.querySelectorAll(".seg-btn")) {
  btn.addEventListener("click", () => {
    if (!state) return;
    state.defaultIsolation = btn.dataset.iso;
    for (const b of document.querySelectorAll(".seg-btn")) {
      b.setAttribute("aria-pressed", String(b === btn));
    }
    markDirty();
  });
}

async function save() {
  if (!state) return;
  try {
    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Save failed");
    state = data.config;
    render();
    setStatus("Saved & synced", "ok");
  } catch (err) {
    setStatus(err.message, "err");
  }
}

document.getElementById("saveBtn").addEventListener("click", save);

document.getElementById("resetBtn").addEventListener("click", async () => {
  try {
    const res = await fetch("/api/reset", { method: "POST" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Reset failed");
    state = data.config;
    render();
    setStatus("Reset to defaults", "ok");
  } catch (err) {
    setStatus(err.message, "err");
  }
});

window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    save();
  }
});

async function init() {
  initTheme();
  try {
    const res = await fetch("/api/config");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    document.getElementById("configPath").textContent = data.configPath;
    catalog = data.catalog;
    state = data.config;
    render();
    setStatus("Synced", "ok");
  } catch (err) {
    const banner = document.getElementById("errorBanner");
    banner.style.display = "block";
    banner.textContent = `Could not load config from local server: ${err.message}`;
    setStatus("Offline", "err");
  }
}

init();
