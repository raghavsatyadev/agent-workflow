import {
  PLAN_ITEMS,
  apiJson,
  createInfoButton,
  createM3Select,
  createSegGroup,
  createTabGuard,
  escHtml,
  initTheme,
  preserveFocus,
  renderConflictBanner,
  renderModelControls
} from "/ui-components.js";
import { renderAnalyticsView } from "/ui-analytics.js";
import { renderGlobalSettings } from "/ui-settings.js";

let state = null, catalog = null, quotaSnap = null, revision = null;
let dirty = false, editSeq = 0, resetArmed = false, resetTimer = 0;
let configPath = "~/.agents/cross-delegate.json", activeRuleIdx = 0, activeTier = "hard", activeView = "pipelines", analyticsRange = "7d";
const $ = (id) => document.getElementById(id);
const setStatus = (msg, kind = "") => { const el = $("status"); el.className = kind; el.textContent = msg; };
const setBanner = (msg) => { const b = $("errorBanner"); b.style.display = msg ? "block" : "none"; b.textContent = msg || ""; };
const disarmReset = () => { resetArmed = false; clearTimeout(resetTimer); $("resetBtn").textContent = "Reset"; };
const markDirty = () => { dirty = true; editSeq += 1; disarmReset(); setStatus("Unsaved changes"); };
window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
const tabGuard = createTabGuard({
  channelName: "agent-workflow-console",
  onLockChange: (locked) => {
    $("tabLockBanner").classList.toggle("hidden", !locked);
    $("pipelinesPane").classList.toggle("pane-locked", locked);
    $("settingsPane").classList.toggle("pane-locked", locked);
    $("pipelinesPane").inert = $("settingsPane").inert = locked;
    $("saveBtn").disabled = $("resetBtn").disabled = locked;
    if (locked) setStatus("Paused (another tab active)");
  },
  onRemoteConfig: (cfg, locked, remoteRev) => {
    if (dirty && !window.confirm("Settings were saved in another tab. Discard your unsaved changes and load them?")) {
      setStatus("Unsaved changes (newer save in other tab)");
      return;
    }
    state = cfg;
    if (remoteRev) revision = remoteRev;
    dirty = false;
    setBanner(""); renderAll();
    if (!locked) setStatus("Synced from other tab", "ok");
  }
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
    tab.dataset.focusKey = `tab:${rule.leadProvider}`;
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
    card.appendChild(renderModelControls({
      cfgObj,
      ariaPrefix: title,
      fallbackProvider,
      catalog,
      providerMeta,
      defaultTarget,
      onMutate: () => { markDirty(); renderAll(); }
    }));
  }
  if (footer) card.appendChild(footer);
  return card;
}

function renderWorkspace() {
  preserveFocus(() => {
    const ws = document.getElementById("workspace");
    ws.innerHTML = "";
    if (activeRuleIdx >= state.rules.length) activeRuleIdx = 0;
    const rule = state.rules[activeRuleIdx];
    if (!rule) {
      ws.dataset.tone = "slate";
      ws.innerHTML = `<div class="ws-head"><div class="ws-title-group"><div><h2 class="ws-title">No provider rules</h2><p class="ws-sub">Click <strong>+ Add provider</strong> above to add a pipeline rule.</p></div></div></div>`;
      return;
    }
    const leadMeta = providerMeta(rule.leadProvider);
  ws.dataset.tone = leadMeta.tone || "slate";
  const opp = rule.leadProvider === "claudeAgent" ? "antigravity" : "claudeAgent";

  // Header
  const head = document.createElement("div");
  head.className = "ws-head";
  const safeLabel = escHtml(leadMeta.label);
  head.innerHTML = `<div class="ws-title-group"><div><h2 class="ws-title">Started in ${safeLabel}</h2><p class="ws-sub">Interactive 3-stage pipeline &amp; settings for threads opened with ${safeLabel}.</p></div></div>`;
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
    pill.dataset.focusKey = `tier-pill:${t}`;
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
  b1.innerHTML = `<div class="ps-head"><span class="setting-label-wrap">${safeLabel} billing limit</span><span>${escHtml(meterText)}</span></div>`;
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
  });
}

function renderGlobal() {
  preserveFocus(() => {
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
  });
}

function renderAll() {
  preserveFocus(() => {
    renderOllamaChip();
    renderTabs();
    renderWorkspace();
    renderGlobal();
  });
}

async function loadAnalytics() {
  const pane = $("analyticsPane");
  pane.innerHTML = `<div class="an-card"><p class="an-sub">Loading savings…</p></div>`;
  try {
    const data = await apiJson(`/api/stats?range=${encodeURIComponent(analyticsRange)}`);
    catalog = data.catalog;
    quotaSnap = data.quota;
    renderAnalyticsView(pane, {
      stats: data.stats, quotaSnap, catalog, state, range: analyticsRange,
      onRangeChange: (next) => { analyticsRange = next; loadAnalytics(); }
    });
  } catch (err) {
    pane.innerHTML = `<div class="an-card"><p class="an-sub">Could not load savings (${escHtml(err.message)}).</p><button type="button" class="btn sm tonal" id="retryAnalyticsBtn">Retry</button></div>`;
    $("retryAnalyticsBtn")?.addEventListener("click", loadAnalytics);
  }
}

function setView(view) {
  activeView = view;
  const isPipes = view === "pipelines", isSettings = view === "settings", isAnalytics = view === "analytics";
  $("pipelinesPane").classList.toggle("hidden", !isPipes);
  $("settingsPane").classList.toggle("hidden", !isSettings);
  $("analyticsPane").classList.toggle("hidden", !isAnalytics);
  document.querySelector(".dock").classList.toggle("hidden", isAnalytics);
  $("viewPipelinesBtn").setAttribute("aria-pressed", String(isPipes));
  $("viewSettingsBtn").setAttribute("aria-pressed", String(isSettings));
  $("viewAnalyticsBtn").setAttribute("aria-pressed", String(isAnalytics));
  if (isAnalytics) loadAnalytics();
}

$("viewPipelinesBtn").addEventListener("click", () => setView("pipelines"));
$("viewSettingsBtn").addEventListener("click", () => setView("settings"));
$("viewAnalyticsBtn").addEventListener("click", () => setView("analytics"));

$("ollamaChip").addEventListener("click", async () => {
  setStatus("Refreshing…");
  try {
    const data = await apiJson("/api/refresh", { method: "POST", headers: { "Content-Type": "application/json" } });
    catalog = data.catalog;
    quotaSnap = data.quota;
    if (!dirty) {
      const cfg = await apiJson("/api/config");
      state = cfg.config;
      revision = cfg.revision || revision;
      setBanner(cfg.configError || "");
    }
    renderAll();
    if (activeView === "analytics") loadAnalytics();
    setStatus(dirty ? "Unsaved changes" : "Refreshed", dirty ? "" : "ok");
  } catch (err) {
    setStatus(`Refresh failed: ${err.message}`, "err");
  }
});

function showConflictBanner() {
  renderConflictBanner($("errorBanner"), {
    onLoadLatest: () => init(false),
    onOverwrite: async () => {
      try {
        const latest = await apiJson("/api/config");
        await save(latest.revision || null);
      } catch (err) {
        setStatus(`Overwrite failed: ${err.message}`, "err");
      }
    }
  });
}

async function save(overrideRevision = null) {
  if (!state || tabGuard.isLocked()) return;
  const seqBefore = editSeq;
  try {
    const headers = { "Content-Type": "application/json" };
    const rev = overrideRevision || revision;
    if (rev) headers["X-Config-Revision"] = rev;
    const data = await apiJson("/api/config", { method: "POST", headers, body: JSON.stringify(state) });
    revision = data.revision || revision;
    if (editSeq === seqBefore) { state = data.config; dirty = false; renderAll(); }
    setBanner("");
    if (data.warnings?.length) setStatus(`Saved, but could not update ${data.warnings.join(", ")}`, "err");
    else setStatus(dirty ? "Saved (newer unsaved edits)" : "Saved & synced", dirty ? "" : "ok");
    tabGuard.broadcastConfig(data.config, revision);
  } catch (err) {
    if (err.status === 409) showConflictBanner();
    setStatus(err.message || "Save failed", "err");
  }
}

$("saveBtn").addEventListener("click", () => save());
window.addEventListener("unhandledrejection", (e) => setStatus(`Request failed: ${e.reason?.message || e.reason}`, "err"));
$("resetBtn").addEventListener("click", async () => {
  if (tabGuard.isLocked()) return;
  if (!resetArmed) {
    resetArmed = true;
    $("resetBtn").textContent = "Reset all settings?";
    resetTimer = setTimeout(disarmReset, 5000);
    return;
  }
  disarmReset();
  try {
    const data = await apiJson("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" } });
    state = data.config; revision = data.revision || revision; dirty = false; activeRuleIdx = 0;
    renderAll();
    setBanner("");
    if (data.warnings?.length) setStatus(`Reset, but could not update ${data.warnings.join(", ")}`, "err");
    else setStatus("Reset to defaults", "ok");
    tabGuard.broadcastConfig(state, revision);
  } catch (err) {
    setStatus(`Reset failed: ${err.message}`, "err");
  }
});
$("takeOverBtn").addEventListener("click", async () => {
  if (dirty && !window.confirm("You have unsaved changes here. Discard them and load the latest settings?")) return;
  tabGuard.claim();
  await init(false);
});
window.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } });

async function init(setupTheme = true) {
  if (setupTheme) initTheme("themeBtn");
  try {
    const data = await apiJson("/api/config");
    configPath = data.configPath || configPath;
    catalog = data.catalog; quotaSnap = data.quota; state = data.config; revision = data.revision || null;
    dirty = false;
    renderAll();
    setBanner(data.configError || "");
    setStatus(data.configError ? "Config file damaged" : "Synced", data.configError ? "err" : "ok");
  } catch (err) {
    setBanner(`Could not load config: ${err.message}`);
    setStatus("Offline", "err");
  }
}
init();
