const TIERS = ["easy", "medium", "hard"];
const OPTION_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "XHigh",
  max: "Max",
  ultrathink: "Ultrathink",
  false: "Off",
  true: "On"
};
const CHEVRON_SVG = `<svg class="m3-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 7.75 10 12.25l4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK_SVG = `<svg class="m3-check" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5 8.2 14.2 15.5 6.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const PLAN_ITEMS = [
  { value: "windowed", label: "5h / Rolling limit" },
  { value: "none", label: "No 5h limit (API)" },
  { value: "unlimited", label: "Unlimited (Local GPU)" }
];

let state = null;
let catalog = null;
let quotaSnap = null;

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

function closeAllMenus(except = null) {
  for (const el of document.querySelectorAll(".m3-select.open")) {
    if (el === except) continue;
    el.classList.remove("open");
    el.querySelector(".m3-select-btn")?.setAttribute("aria-expanded", "false");
  }
}

document.addEventListener("click", (e) => { if (!e.target.closest(".m3-select")) closeAllMenus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllMenus(); });

function setStatus(msg, kind = "") {
  const el = document.getElementById("status");
  el.className = kind;
  el.textContent = msg;
}

function updateSummary() {
  if (!state) return;
  const iso = state.defaultIsolation === "worktree" ? "worktree" : "shared";
  document.getElementById("flowSummary").textContent =
    state.enabled ? `${state.rules.length} routing rules (${iso})` : "Disabled (same-family only)";
  document.getElementById("reviewSummary").textContent =
    state.councilReview ? "Lead + council review" : (state.autoReview ? "Lead inspects diff" : "Manual review");

  const chip = document.getElementById("ollamaChip");
  const ol = catalog?.ollama;
  if (ol?.online) {
    chip.classList.add("online");
    chip.textContent = `Ollama: ${ol.models.length} local`;
  } else {
    chip.classList.remove("online");
    chip.textContent = "Ollama: offline";
  }
}

function markDirty() {
  setStatus("Unsaved changes");
  updateSummary();
}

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
  const cur = items.find((i) => i.value === value) || { value, label: value || items[0]?.label || "Select" };
  labelEl.textContent = cur.label;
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
    opt.setAttribute("aria-selected", String(item.value === cur.value));
    opt.innerHTML = `<span>${item.label}</span>${CHECK_SVG}`;
    opt.addEventListener("click", () => {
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

function providerMeta(id) {
  return catalog[id] || catalog.antigravity;
}

function defaultTierTarget(providerId) {
  const meta = providerMeta(providerId);
  const firstModel = meta.models[0]?.id || "default";
  const firstOpt = meta.optionValues[Math.min(1, meta.optionValues.length - 1)] || "medium";
  return { provider: meta.id, model: firstModel, options: { [meta.optionKey]: firstOpt } };
}

function renderRuleCard(rule, idx) {
  const leadMeta = providerMeta(rule.leadProvider);
  const card = document.createElement("article");
  card.className = "world";
  card.dataset.tone = leadMeta.tone || "slate";

  const providerItems = Object.values(catalog).map((p) => ({ value: p.id, label: p.label }));
  const usedByOthers = new Set(
    state.rules.filter((_, i) => i !== idx).map((r) => r.leadProvider)
  );
  const leadItems = providerItems.filter((p) => p.value === rule.leadProvider || !usedByOthers.has(p.value));

  const head = document.createElement("div");
  head.className = "world-head";

  const leadBox = document.createElement("div");
  leadBox.className = "world-lead";
  const prefix = document.createElement("span");
  prefix.className = "world-prefix";
  prefix.textContent = "Started in";
  const leadSel = createM3Select({
    ariaLabel: `Rule ${idx + 1} lead provider`,
    items: leadItems,
    value: rule.leadProvider,
    onChange: (val) => {
      rule.leadProvider = val;
      markDirty();
      renderRules();
    }
  });
  leadBox.append(prefix, leadSel);
  head.append(leadBox);

  if (state.rules.length > 1) {
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "remove-btn";
    rm.textContent = "Remove";
    rm.addEventListener("click", () => {
      state.rules.splice(idx, 1);
      markDirty();
      renderRules();
    });
    head.append(rm);
  }

  const colHead = document.createElement("div");
  colHead.className = "tier-head";
  colHead.innerHTML = "<span>Tier</span><span>Provider</span><span>Model</span><span>Level</span>";

  const list = document.createElement("div");
  list.className = "tier-list";

  for (const tier of TIERS) {
    const t = rule.tiers[tier];
    const tMeta = providerMeta(t.provider);
    const row = document.createElement("div");
    row.className = "tier-row";

    const badge = document.createElement("span");
    badge.className = "tier-badge";
    badge.textContent = tier;

    const provSel = createM3Select({
      ariaLabel: `Rule ${idx + 1} ${tier} provider`,
      items: providerItems,
      value: t.provider,
      onChange: (newProv) => {
        rule.tiers[tier] = defaultTierTarget(newProv);
        markDirty();
        renderRules();
      }
    });

    const modelItems = [
      ...tMeta.models.map((m) => ({ value: m.id, label: m.label })),
      { value: "__custom__", label: "Custom model ID…" }
    ];
    if (!modelItems.some((m) => m.value === t.model)) {
      modelItems.unshift({ value: t.model, label: t.model });
    }

    const modelSel = createM3Select({
      ariaLabel: `Rule ${idx + 1} ${tier} model`,
      items: modelItems,
      value: t.model,
      onChange: (val) => {
        if (val === "__custom__") {
          const custom = window.prompt(`Enter custom model ID for ${tMeta.label}:`, t.model || "");
          if (!custom || !custom.trim()) return;
          t.model = custom.trim();
        } else {
          t.model = val;
        }
        markDirty();
        renderRules();
      }
    });

    const optKey = tMeta.optionKey;
    const curOpt = String(t.options?.[optKey] ?? tMeta.optionValues[0]);
    const optSel = createM3Select({
      ariaLabel: `Rule ${idx + 1} ${tier} ${tMeta.optionLabel}`,
      items: tMeta.optionValues.map((v) => ({ value: v, label: OPTION_LABELS[v] || v })),
      value: curOpt,
      onChange: (val) => {
        t.options = { [optKey]: optKey === "think" ? val === "true" : val };
        markDirty();
        renderRules();
      }
    });

    row.append(badge, provSel, modelSel, optSel);
    list.append(row);
  }

  card.append(head, colHead, list);
  return card;
}

function renderRules() {
  const grid = document.getElementById("rulesGrid");
  grid.innerHTML = "";
  state.rules.forEach((rule, idx) => grid.appendChild(renderRuleCard(rule, idx)));

  const addBtn = document.getElementById("addRuleBtn");
  const used = new Set(state.rules.map((r) => r.leadProvider));
  const remaining = Object.keys(catalog || {}).filter((id) => !used.has(id));
  addBtn.disabled = remaining.length === 0;
  addBtn.textContent = remaining.length === 0 ? "All providers configured" : "+ Add routing rule";
}

function renderQuotaBand() {
  if (!state.quota) state.quota = { minRemainingPct: 10, maxConsecutiveFailures: 2, pauseWithPlanKeeper: true, providerPlans: {} };
  const q = state.quota;

  const minSlot = document.getElementById("minQuotaSlot");
  minSlot.innerHTML = "";
  minSlot.appendChild(createM3Select({
    ariaLabel: "Low quota threshold",
    items: [5, 10, 15, 20].map((v) => ({ value: String(v), label: `${v}%` })),
    value: String(q.minRemainingPct ?? 10),
    onChange: (v) => { q.minRemainingPct = Number(v); markDirty(); renderQuotaBand(); }
  }));

  const failSlot = document.getElementById("maxFailSlot");
  failSlot.innerHTML = "";
  failSlot.appendChild(createM3Select({
    ariaLabel: "Unresponsive failure limit",
    items: [1, 2, 3].map((v) => ({ value: String(v), label: `${v} ${v === 1 ? "fail" : "fails"}` })),
    value: String(q.maxConsecutiveFailures ?? 2),
    onChange: (v) => { q.maxConsecutiveFailures = Number(v); markDirty(); renderQuotaBand(); }
  }));

  document.getElementById("pauseWithPlanKeeper").checked = q.pauseWithPlanKeeper !== false;

  const grid = document.getElementById("planChips");
  grid.innerHTML = "";
  for (const [id, meta] of Object.entries(catalog)) {
    const planType = q.providerPlans?.[id] || (id === "ollama" ? "unlimited" : "windowed");
    const live = quotaSnap?.providers?.[id];
    const tile = document.createElement("div");
    tile.className = "prov-tile";

    const top = document.createElement("div");
    top.className = "prov-top";
    const name = document.createElement("span");
    name.className = "prov-name";
    name.textContent = meta.label;

    const meter = document.createElement("span");
    meter.className = "prov-meter";
    let pct = null;
    if (planType === "unlimited") {
      meter.classList.add("ok");
      meter.textContent = id === "ollama" ? (meta.online ? "Local · Online" : "Local · Offline") : "Unlimited";
      pct = 100;
    } else if (planType === "none") {
      meter.textContent = "No cap";
    } else if (typeof live?.remainingPct === "number") {
      pct = live.remainingPct;
      meter.textContent = `${pct}% left`;
      meter.classList.add(pct < (q.minRemainingPct ?? 10) ? "low" : "ok");
    } else {
      meter.textContent = "No live meter";
    }
    top.append(name, meter);
    tile.appendChild(top);

    if (pct !== null) {
      const bar = document.createElement("div");
      bar.className = "prov-bar";
      const fill = document.createElement("div");
      fill.className = "prov-bar-fill" + (planType === "unlimited" ? " ok" : (pct < (q.minRemainingPct ?? 10) ? " low" : " ok"));
      fill.style.width = `${Math.max(2, pct)}%`;
      bar.appendChild(fill);
      tile.appendChild(bar);
    }

    const planSel = createM3Select({
      ariaLabel: `${meta.label} billing limit`,
      items: PLAN_ITEMS,
      value: planType,
      onChange: (next) => {
        q.providerPlans = { ...(q.providerPlans || {}), [id]: next };
        markDirty();
        renderQuotaBand();
      }
    });
    tile.appendChild(planSel);
    grid.appendChild(tile);
  }
}

function render() {
  for (const id of ["enabled", "autoReview", "councilReview", "skipUnitTests"]) {
    document.getElementById(id).checked = !!state[id];
  }
  for (const btn of document.querySelectorAll(".seg-btn")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.iso === (state.defaultIsolation || "shared")));
  }
  renderQuotaBand();
  renderRules();
  updateSummary();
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

document.getElementById("addRuleBtn").addEventListener("click", () => {
  if (!state || !catalog) return;
  const used = new Set(state.rules.map((r) => r.leadProvider));
  const nextLead = Object.keys(catalog).find((id) => !used.has(id));
  if (!nextLead) return;
  const target = nextLead === "claudeAgent" ? "antigravity" : "claudeAgent";
  state.rules.push({
    leadProvider: nextLead,
    tiers: {
      easy: defaultTierTarget(catalog.ollama?.online ? "ollama" : target),
      medium: defaultTierTarget(target),
      hard: defaultTierTarget(target)
    }
  });
  markDirty();
  renderRules();
});

document.getElementById("pauseWithPlanKeeper").addEventListener("change", (e) => {
  if (!state) return;
  state.quota = { ...(state.quota || {}), pauseWithPlanKeeper: e.target.checked };
  markDirty();
});

document.getElementById("ollamaChip").addEventListener("click", async () => {
  try {
    setStatus("Refreshing models…");
    const res = await fetch("/api/refresh", { method: "POST" });
    const data = await res.json();
    if (data.ok) {
      catalog = data.catalog;
      quotaSnap = data.quota;
      render();
      setStatus("Models & quotas refreshed", "ok");
    }
  } catch (err) {
    setStatus(err.message, "err");
  }
});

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
  const res = await fetch("/api/reset", { method: "POST" });
  const data = await res.json();
  if (res.ok && data.ok) {
    state = data.config;
    render();
    setStatus("Reset to defaults", "ok");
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
    quotaSnap = data.quota;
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
