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

    const modelSel = document.createElement("select");
    modelSel.setAttribute("aria-label", `${dirKey} ${tier} model`);
    for (const m of meta.models) {
      const opt = document.createElement("option");
      opt.value = m.id;
      opt.textContent = m.label;
      if (m.id === cur.model) opt.selected = true;
      modelSel.appendChild(opt);
    }
    modelSel.addEventListener("change", () => {
      state[dirKey][tier].model = modelSel.value;
      markDirty();
    });

    const optSel = document.createElement("select");
    optSel.setAttribute("aria-label", `${dirKey} ${tier} ${optTitle}`);
    const curVal = cur.options?.[meta.optionKey] || meta.optionValues[1];
    for (const val of meta.optionValues) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = OPTION_LABELS[val] || val;
      if (val === curVal) opt.selected = true;
      optSel.appendChild(opt);
    }
    optSel.addEventListener("change", () => {
      state[dirKey][tier].options = { [meta.optionKey]: optSel.value };
      markDirty();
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
