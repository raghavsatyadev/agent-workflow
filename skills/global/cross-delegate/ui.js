import {
  OPTION_LABELS,
  PLAN_ITEMS,
  createInfoButton,
  createM3Select,
  createSegGroup,
  createTabGuard,
  escHtml,
  initTheme
} from "/ui-components.js";
import { renderAnalyticsView } from "/ui-analytics.js";
import { renderGlobalSettings } from "/ui-settings.js";

let state = null;
let catalog = null;
let quotaSnap = null;
let configPath = "~/.agents/cross-delegate.json", activeRuleIdx = 0, activeTier = "hard", activeView = "pipelines", analyticsRange = "7d";
const $ = (id) => document.getElementById(id);
const setStatus = (msg, kind = "") => { const el = $("status"); el.className = kind; el.textContent = msg; };
const markDirty = () => setStatus("Unsaved changes");
const tabGuard = createTabGuard({
  channelName: "agent-workflow-console",
  onLockChange: (locked) => {
    $("tabLockBanner").classList.toggle("hidden", !locked);
    $("pipelinesPane").classList.toggle("pane-locked", locked);
    $("settingsPane").classList.toggle("pane-locked", locked);
    $("saveBtn").disabled = $("resetBtn").disabled = locked;
    if (locked) setStatus("Paused (another tab active)");
  },
  onRemoteConfig: (cfg, locked) => { state = cfg; renderAll(); if (!locked) setStatus("Synced from other tab", "ok"); }
});

function providerMeta(id) {
  return catalog[id] || catalog.antigravity;
}

function defaultTarget(providerId) {
  const meta = providerMeta(providerId);
  return {
    mode: "custom",
    provider: meta.id,
    model: meta.models[0]?.id || "default",
    options: { [meta.optionKey]: meta.optionValues[Math.min(1, meta.optionValues.length - 1)] || "medium" }
  };
}

function shortModel(modelId) {
  if (!modelId) return "Auto";
  return modelId.replace(/^claude-/, "").replace(/^gemini-(4-)?/, "").replace(/-(\d+)-(\d+)$/, " $1.$2");
}

function renderOllamaChip() {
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

function renderTabs() {
  const nav = document.getElementById("providerTabs");
  nav.innerHTML = "";
  const q = state.quota || {};

  state.rules.forEach((rule, idx) => {
    const meta = providerMeta(rule.leadProvider);
    const live = quotaSnap?.providers?.[rule.leadProvider];
    const planType = q.providerPlans?.[rule.leadProvider] || (rule.leadProvider === "ollama" ? "unlimited" : "windowed");

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "prov-tab";
    tab.dataset.tone = meta.tone || "slate";
    tab.setAttribute("aria-selected", String(idx === activeRuleIdx));

    let badgeHtml = "";
    if (planType === "unlimited") badgeHtml = `<span class="tab-badge ok">GPU</span>`;
    else if (typeof live?.remainingPct === "number") {
      const cls = live.remainingPct <= (q.minRemainingPct ?? 10) ? "low" : "ok";
      badgeHtml = `<span class="tab-badge ${cls}">${live.remainingPct}%</span>`;
    }
    tab.innerHTML = `<span>${escHtml(meta.label)}</span>${badgeHtml}`;
    tab.addEventListener("click", () => {
      activeRuleIdx = idx;
      renderAll();
    });
    nav.appendChild(tab);
  });

  const used = new Set(state.rules.map((r) => r.leadProvider));
  const remaining = Object.keys(catalog).filter((id) => !used.has(id));
  if (remaining.length) {
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn tonal sm";
    addBtn.textContent = "+ Add provider";
    addBtn.addEventListener("click", () => {
      const nextLead = remaining[0];
      const opp = nextLead === "claudeAgent" ? "antigravity" : "claudeAgent";
      state.rules.push({
        leadProvider: nextLead,
        isolation: state.defaultIsolation || "shared",
        plan: { mode: "auto" },
        review: { mode: "auto" },
        tiers: {
          easy: defaultTarget(catalog.ollama?.online ? "ollama" : opp),
          medium: defaultTarget(opp),
          hard: defaultTarget(opp)
        }
      });
      activeRuleIdx = state.rules.length - 1;
      markDirty();
      renderAll();
    });
    nav.appendChild(addBtn);
  }
}

function renderModelControls(cfgObj, ariaPrefix, fallbackProvider) {
  const box = document.createElement("div");
  box.className = "stage-fields";
  const provId = cfgObj.provider || fallbackProvider;
  const meta = providerMeta(provId);
  const provItems = Object.values(catalog).map((p) => ({ value: p.id, label: p.label }));

  const addField = (label, el) => {
    const row = document.createElement("div");
    row.className = "field-row";
    const l = document.createElement("span");
    l.className = "field-lbl";
    l.textContent = label;
    row.append(l, el);
    box.appendChild(row);
  };

  addField("Provider", createM3Select({
    ariaLabel: `${ariaPrefix} provider`,
    items: provItems,
    value: provId,
    onChange: (newProv) => {
      const d = defaultTarget(newProv);
      cfgObj.provider = d.provider;
      cfgObj.model = d.model;
      cfgObj.options = d.options;
      markDirty();
      renderAll();
    }
  }));

  const modelItems = [
    ...meta.models.map((m) => ({ value: m.id, label: m.label })),
    { value: "__custom__", label: "Custom model ID…" }
  ];
  const curModel = cfgObj.model || meta.models[0]?.id || "default";
  if (!modelItems.some((m) => m.value === curModel)) modelItems.unshift({ value: curModel, label: curModel });

  addField("Model", createM3Select({
    ariaLabel: `${ariaPrefix} model`,
    items: modelItems,
    value: curModel,
    onChange: (val) => {
      if (val === "__custom__") {
        const custom = window.prompt(`Custom model ID for ${meta.label}:`, curModel);
        if (!custom || !custom.trim()) return;
        cfgObj.model = custom.trim();
      } else {
        cfgObj.model = val;
      }
      markDirty();
      renderAll();
    }
  }));

  const optKey = meta.optionKey;
  const curOpt = String(cfgObj.options?.[optKey] ?? meta.optionValues[0]);
  addField(meta.optionLabel, createM3Select({
    ariaLabel: `${ariaPrefix} ${meta.optionLabel}`,
    items: meta.optionValues.map((v) => ({ value: v, label: OPTION_LABELS[v] || v })),
    value: curOpt,
    onChange: (val) => {
      cfgObj.options = { [optKey]: optKey === "think" ? val === "true" : val };
      markDirty();
      renderAll();
    }
  }));

  return box;
}

function renderStageCard({ num, title, cfgObj, autoDesc, fallbackProvider, extraTop = null, subLabel = null, footer = null, badge = null, dimmed = false }) {
  const card = document.createElement("div");
  card.className = "stage" + (dimmed ? " stage-dim" : "");
  const top = document.createElement("div");
  top.className = "stage-top";
  const badgeHtml = badge ? `<span class="stage-badge">${badge}</span>` : "";
  top.innerHTML = `<div><div class="stage-num">${num}${badgeHtml}</div><h3 class="stage-title">${title}</h3></div>`;
  top.appendChild(createSegGroup(
    [{ value: "auto", label: "Lead" }, { value: "custom", label: "Delegate" }],
    cfgObj.mode || "auto",
    (mode) => {
      cfgObj.mode = mode;
      if (mode === "custom" && !cfgObj.provider) {
        Object.assign(cfgObj, defaultTarget(fallbackProvider));
      }
      markDirty();
      renderAll();
    },
    `${title} mode`
  ));
  card.appendChild(top);
  const sub = document.createElement("div");
  sub.className = "stage-subslot";
  if (extraTop) sub.appendChild(extraTop);
  else if (subLabel) sub.innerHTML = `<span class="stage-subpill">${subLabel}</span>`;
  card.appendChild(sub);

  if ((cfgObj.mode || "auto") === "auto") {
    const note = document.createElement("div");
    note.className = "auto-note";
    note.textContent = autoDesc;
    card.appendChild(note);
  } else {
    card.appendChild(renderModelControls(cfgObj, title, fallbackProvider));
  }
  if (footer) card.appendChild(footer);
  return card;
}

function renderWorkspace() {
  const ws = document.getElementById("workspace");
  ws.innerHTML = "";
  if (activeRuleIdx >= state.rules.length) activeRuleIdx = 0;
  const rule = state.rules[activeRuleIdx];
  const leadMeta = providerMeta(rule.leadProvider);
  ws.dataset.tone = leadMeta.tone || "slate";
  const opp = rule.leadProvider === "claudeAgent" ? "antigravity" : "claudeAgent";

  // Header
  const head = document.createElement("div");
  head.className = "ws-head";
  head.innerHTML = `<div class="ws-title-group"><div><h2 class="ws-title">Started in ${leadMeta.label}</h2><p class="ws-sub">Interactive 3-stage pipeline &amp; settings for threads opened with ${leadMeta.label}.</p></div></div>`;
  if (state.rules.length > 1) {
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "remove-btn";
    rm.textContent = "Remove provider";
    rm.addEventListener("click", () => {
      state.rules.splice(activeRuleIdx, 1);
      activeRuleIdx = Math.max(0, activeRuleIdx - 1);
      markDirty();
      renderAll();
    });
    head.appendChild(rm);
  }
  ws.appendChild(head);
  if (!state.enabled) {
    ws.appendChild(Object.assign(document.createElement("div"), {
      className: "paused-pill",
      textContent: "Cross-delegate is off — all stages run on your active lead model."
    }));
  }

  // Timeline
  const tl = document.createElement("div");
  tl.className = "timeline" + (state.enabled ? "" : " tl-paused");

  const planCard = renderStageCard({
    num: "01 · Plan",
    title: "Planner",
    cfgObj: rule.plan,
    autoDesc: `Active lead: uses whichever ${leadMeta.label} model you picked in T3 Code's dropdown.`,
    fallbackProvider: opp,
    subLabel: "All tiers · spec & brief"
  });

  const tierTabs = createSegGroup(
    [{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }],
    activeTier,
    (t) => { activeTier = t; renderWorkspace(); },
    "Implementation complexity tier"
  );
  const tierFooter = document.createElement("div");
  tierFooter.className = "tier-strip";
  for (const t of ["easy", "medium", "hard"]) {
    const tc = rule.tiers[t];
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "tier-summary" + (t === activeTier ? " active" : "");
    pill.textContent = `${t[0].toUpperCase()}: ${tc.mode === "auto" ? "Auto" : shortModel(tc.model)}`;
    pill.addEventListener("click", () => { activeTier = t; renderWorkspace(); });
    tierFooter.appendChild(pill);
  }
  const implCard = renderStageCard({
    num: "02 · Implement",
    title: `Implementer (${activeTier})`,
    cfgObj: rule.tiers[activeTier],
    autoDesc: `Active lead: keeps ${activeTier} tasks on your ${leadMeta.label} model (no delegation).`,
    fallbackProvider: opp,
    extraTop: tierTabs,
    footer: tierFooter,
    badge: state.skipUnitTests ? "No unit-test TDD" : null
  });

  const hasCouncil = state.autoReview && state.councilReview;
  const revCard = renderStageCard({
    num: "03 · Review",
    title: hasCouncil ? "Review & Council" : "Reviewer",
    cfgObj: rule.review,
    autoDesc: !state.autoReview
      ? "Skipped: Auto review is off in Settings."
      : `Active lead: reviewed by your ${leadMeta.label} lead model.${hasCouncil ? " Hard tasks also get a second Council reviewer." : ""}`,
    fallbackProvider: opp,
    dimmed: !state.autoReview,
    subLabel: !state.autoReview ? "Skipped" : (hasCouncil ? "+ Council on Hard" : "Diff & verify")
  });

  const a1 = Object.assign(document.createElement("div"), { className: "stage-arrow", textContent: "→" });
  const a2 = Object.assign(document.createElement("div"), { className: "stage-arrow", textContent: "→" });
  tl.append(planCard, a1, implCard, a2, revCard);
  ws.appendChild(tl);

  // Per-provider settings strip
  const ps = document.createElement("div");
  ps.className = "prov-settings";
  const q = state.quota || {};
  const planType = q.providerPlans?.[rule.leadProvider] || (rule.leadProvider === "ollama" ? "unlimited" : "windowed");
  const live = quotaSnap?.providers?.[rule.leadProvider];

  const b1 = document.createElement("div");
  b1.className = "ps-block";
  const meterText = planType === "unlimited"
    ? (rule.leadProvider === "ollama" ? (leadMeta.online ? "Local · Online" : "Local · Offline") : "Unlimited")
    : planType === "none" ? "No 5h cap"
    : typeof live?.remainingPct === "number" ? `${live.remainingPct}% remaining` : "No live meter";
  b1.innerHTML = `<div class="ps-head"><span class="setting-label-wrap">${leadMeta.label} billing limit</span><span>${meterText}</span></div>`;
  b1.querySelector(".setting-label-wrap").appendChild(createInfoButton(
    `${leadMeta.label} billing limit`,
    "Tells quota pacing how this provider bills: 5h/Rolling tracks window caps, No 5h limit skips cap warnings (API/BYOK), and Unlimited treats local GPU models as always available.",
    "left"
  ));
  if (planType === "unlimited" || typeof live?.remainingPct === "number") {
    const pct = planType === "unlimited" ? 100 : live.remainingPct;
    const low = planType !== "unlimited" && pct <= (q.minRemainingPct ?? 10);
    b1.insertAdjacentHTML("beforeend", `<div class="prov-bar"><div class="prov-bar-fill${low ? " low" : ""}" style="width:${Math.max(2, pct)}%"></div></div>`);
  }
  b1.appendChild(createM3Select({
    ariaLabel: `${leadMeta.label} billing limit`,
    items: PLAN_ITEMS,
    value: planType,
    onChange: (next) => {
      state.quota.providerPlans = { ...(state.quota.providerPlans || {}), [rule.leadProvider]: next };
      markDirty();
      renderAll();
    }
  }));

  const b2 = document.createElement("div");
  b2.className = "ps-block";
  b2.innerHTML = `<div class="ps-head"><span class="setting-label-wrap">Workspace isolation</span></div>`;
  b2.querySelector(".setting-label-wrap").appendChild(createInfoButton(
    "Workspace isolation",
    "Shared checkout edits directly in your active working tree (fast, sequential). Isolated worktree gives each delegate its own git worktree & branch (best for parallel tasks or separate PRs).",
    "right"
  ));
  b2.appendChild(createSegGroup(
    [{ value: "shared", label: "Shared checkout" }, { value: "worktree", label: "Isolated worktree" }],
    rule.isolation || state.defaultIsolation || "shared",
    (iso) => { rule.isolation = iso; markDirty(); renderWorkspace(); },
    `${leadMeta.label} workspace isolation`
  ));

  ps.append(b1, b2);
  ws.appendChild(ps);
}

function renderGlobal() {
  renderGlobalSettings(document.getElementById("globalSettings"), {
    state,
    catalog,
    configPath,
    onMutate: (refreshWorkspace) => {
      markDirty();
      if (refreshWorkspace) renderAll();
      else renderGlobal();
    }
  });
}

function renderAll() {
  renderOllamaChip();
  renderTabs();
  renderWorkspace();
  renderGlobal();
}

async function loadAnalytics() {
  const pane = document.getElementById("analyticsPane");
  const res = await fetch(`/api/stats?range=${encodeURIComponent(analyticsRange)}`);
  const data = await res.json();
  if (!data.ok) return;
  catalog = data.catalog;
  quotaSnap = data.quota;
  renderAnalyticsView(pane, {
    stats: data.stats, quotaSnap, catalog, state, range: analyticsRange,
    onRangeChange: (next) => { analyticsRange = next; loadAnalytics(); }
  });
}

function setView(view) {
  activeView = view;
  const isPipes = view === "pipelines";
  const isSettings = view === "settings";
  const isAnalytics = view === "analytics";
  document.getElementById("pipelinesPane").classList.toggle("hidden", !isPipes);
  document.getElementById("settingsPane").classList.toggle("hidden", !isSettings);
  document.getElementById("analyticsPane").classList.toggle("hidden", !isAnalytics);
  document.querySelector(".dock").classList.toggle("hidden", isAnalytics);
  document.getElementById("viewPipelinesBtn").setAttribute("aria-pressed", String(isPipes));
  document.getElementById("viewSettingsBtn").setAttribute("aria-pressed", String(isSettings));
  document.getElementById("viewAnalyticsBtn").setAttribute("aria-pressed", String(isAnalytics));
  if (isAnalytics) loadAnalytics();
}

document.getElementById("viewPipelinesBtn").addEventListener("click", () => setView("pipelines"));
document.getElementById("viewSettingsBtn").addEventListener("click", () => setView("settings"));
document.getElementById("viewAnalyticsBtn").addEventListener("click", () => setView("analytics"));

document.getElementById("ollamaChip").addEventListener("click", async () => {
  setStatus("Refreshing…");
  const res = await fetch("/api/refresh", { method: "POST", headers: { "Content-Type": "application/json" } });
  const data = await res.json();
  if (data.ok) {
    catalog = data.catalog;
    quotaSnap = data.quota;
    renderAll();
    if (activeView === "analytics") loadAnalytics();
    setStatus("Refreshed", "ok");
  }
});

async function save() {
  if (!state || tabGuard.isLocked()) return;
  const res = await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state) });
  const data = await res.json();
  if (res.ok && data.ok) {
    state = data.config;
    renderAll();
    setStatus("Saved & synced", "ok");
    tabGuard.broadcastConfig(state);
  } else {
    setStatus(data.error || "Save failed", "err");
  }
}

document.getElementById("saveBtn").addEventListener("click", save);
window.addEventListener("unhandledrejection", (e) => setStatus(`Request failed: ${e.reason?.message || e.reason}`, "err"));
document.getElementById("resetBtn").addEventListener("click", async () => {
  if (tabGuard.isLocked()) return;
  const res = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" } });
  const data = await res.json();
  if (res.ok && data.ok) {
    state = data.config;
    activeRuleIdx = 0;
    renderAll();
    setStatus("Reset to defaults", "ok");
    tabGuard.broadcastConfig(state);
  }
});
document.getElementById("takeOverBtn").addEventListener("click", async () => {
  tabGuard.claim();
  await init(false);
  setStatus("Active here · synced", "ok");
});
window.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } });

async function init(setupTheme = true) {
  if (setupTheme) initTheme("themeBtn");
  try {
    const res = await fetch("/api/config");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    configPath = data.configPath || configPath;
    catalog = data.catalog;
    quotaSnap = data.quota;
    state = data.config;
    renderAll();
    setStatus("Synced", "ok");
  } catch (err) {
    const b = document.getElementById("errorBanner");
    b.style.display = "block";
    b.textContent = `Could not load config: ${err.message}`;
    setStatus("Offline", "err");
  }
}
init();
