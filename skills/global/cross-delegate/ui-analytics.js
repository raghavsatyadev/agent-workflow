import { createSegGroup } from "/ui-components.js";

const PROVIDER_COLORS = {
  claudeAgent: "oklch(0.66 0.14 45)",
  antigravity: "oklch(0.66 0.14 252)",
  codex: "oklch(0.66 0.12 152)",
  opencode: "oklch(0.66 0.13 312)",
  openclaw: "oklch(0.70 0.13 80)",
  ollama: "oklch(0.66 0.04 250)"
};

function fmtTokens(n) {
  if (!n) return "0";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function fmtUsd(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

function fmtReset(iso) {
  if (!iso) return "";
  const ms = Date.parse(iso) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "resetting";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return `${h}h ${m}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

function smoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const cx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

function buildAreaChart(stats, catalog) {
  const W = 640, H = 190, PAD_L = 42, PAD_R = 14, PAD_T = 14, PAD_B = 26;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const series = stats.series || [];
  const providers = stats.byProvider.length
    ? stats.byProvider.map((p) => p.provider)
    : ["antigravity", "claudeAgent"];

  let maxVal = 0;
  for (const b of series) {
    for (const p of providers) {
      maxVal = Math.max(maxVal, b.byProvider?.[p] || 0);
    }
  }
  if (maxVal === 0) maxVal = 100000;

  const gridLines = [0, 0.5, 1].map((frac) => {
    const y = PAD_T + plotH * (1 - frac);
    const label = fmtTokens(Math.round(maxVal * frac));
    return `<line x1="${PAD_L}" y1="${y}" x2="${W - PAD_R}" y2="${y}" class="chart-grid"/><text x="${PAD_L - 8}" y="${y + 4}" class="chart-axis" text-anchor="end">${label}</text>`;
  }).join("");

  const paths = providers.map((prov, pIdx) => {
    const color = PROVIDER_COLORS[prov] || PROVIDER_COLORS.ollama;
    const pts = series.map((b, i) => {
      const x = PAD_L + (series.length > 1 ? (i / (series.length - 1)) * plotW : plotW / 2);
      const y = PAD_T + plotH * (1 - ((b.byProvider?.[prov] || 0) / maxVal));
      return [x, y];
    });
    const line = smoothPath(pts);
    const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${pts[0][0].toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`;
    const gradId = `cg-${pIdx}`;
    return `
      <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
      </linearGradient></defs>
      <path d="${area}" fill="url(#${gradId})"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>
    `;
  }).join("");

  const firstTs = series[0]?.ts ? new Date(series[0].ts) : new Date();
  const lastTs = series[series.length - 1]?.ts ? new Date(series[series.length - 1].ts) : new Date();
  const fmtTick = (d) => stats.range === "24h"
    ? d.toLocaleTimeString([], { hour: "numeric" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });

  return `
    <svg viewBox="0 0 ${W} ${H}" class="area-svg" role="img" aria-label="Delegated tokens over time">
      ${gridLines}
      ${paths}
      <text x="${PAD_L}" y="${H - 6}" class="chart-axis">${fmtTick(firstTs)}</text>
      <text x="${W - PAD_R}" y="${H - 6}" class="chart-axis" text-anchor="end">${fmtTick(lastTs)}</text>
    </svg>
  `;
}

function configuredProviderSet(state) {
  const set = new Set();
  for (const r of state?.rules || []) {
    if (r?.leadProvider) set.add(r.leadProvider);
    for (const t of Object.values(r?.tiers || {})) {
      if (t?.provider) set.add(t.provider);
    }
  }
  if (state?.decisionModel?.backend === "local") set.add("ollama");
  return set;
}

const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function buildPacedLimits(quotaSnap, catalog, allowed) {
  const wrap = document.createElement("section");
  wrap.className = "an-card";
  wrap.innerHTML = `<div class="an-head"><h3>Live Quota &amp; Pacing</h3><span class="an-sub">Remaining window capacity with reset countdowns</span></div>`;
  const list = document.createElement("div");
  list.className = "limit-list";

  for (const [id, p] of Object.entries(quotaSnap?.providers || {})) {
    if (allowed && allowed.size && !allowed.has(id)) continue;
    const meta = catalog[id] || { label: id, tone: "slate" };
    const color = PROVIDER_COLORS[id] || PROVIDER_COLORS.ollama;
    const bucketRank = (lbl) => (/5-?h/i.test(lbl) ? 0 : /week/i.test(lbl) ? 1 : 2);
    const rows = Array.isArray(p.buckets) && p.buckets.length
      ? [...p.buckets]
          .sort((a, b) => bucketRank(a.label) - bucketRank(b.label))
          .map((b) => ({
            sub: /5-?h/i.test(b.label) ? "5-hour" : /week/i.test(b.label) ? "Weekly" : b.label,
            pct: typeof b.remainingPct === "number" ? b.remainingPct : null,
            expiredStale: !!b.expiredStale,
            resetsAt: b.resetsAt
          }))
      : [{
          sub: p.unlimited ? "Local GPU" : (p.planType === "none" ? "Pay-as-you-go" : "5-hour"),
          pct: p.unlimited ? 100 : (typeof p.remainingPct === "number" ? p.remainingPct : null),
          valText: p.unlimited ? "Unlimited" : (p.planType === "none" ? "No window cap" : null),
          resetsAt: p.resetsAt
        }];

    const group = document.createElement("div");
    group.className = "limit-group";
    group.innerHTML = `<div class="limit-group-head"><span class="dot" style="background:${color}"></span><span>${escHtml(meta.label)}</span>${p.stale && !p.unlimited && p.planType !== "none" ? '<span class="stage-badge">stale</span>' : ""}</div>`;

    for (const r of rows) {
      const resetStr = fmtReset(r.resetsAt);
      const valHtml = r.valText
        ? r.valText
        : (r.pct !== null
          ? `<strong${!p.unlimited && p.planType === "windowed" && r.pct <= (quotaSnap.thresholdPct ?? 10) ? ' style="color:var(--err)"' : ""}>${r.pct}%</strong> left`
          : (r.expiredStale ? "Stale · refresh needed" : "No live meter"));
      const row = document.createElement("div");
      row.className = "limit-row";
      row.innerHTML = `
        <div class="limit-meta">
          <span class="limit-sub">${escHtml(r.sub)}</span>
          <span class="limit-val">${valHtml}</span>
        </div>
        <div class="paced-track">
          ${r.pct !== null ? `<div class="paced-fill" style="width:${Math.max(2, r.pct)}%;background:${color}"></div>` : ""}
          ${resetStr ? `<span class="reset-pill">↻ ${resetStr}</span>` : ""}
        </div>
      `;
      group.appendChild(row);
    }
    list.appendChild(group);
  }
  wrap.appendChild(list);
  return wrap;
}

export function renderAnalyticsView(container, { stats, quotaSnap, catalog, state, range, onRangeChange }) {
  container.innerHTML = "";
  const allowed = configuredProviderSet(state);

  const topBar = document.createElement("div");
  topBar.className = "an-topbar";
  topBar.innerHTML = `<div><h2 class="an-title">Savings &amp; Quota Analytics</h2><p class="an-sub">Tracks cross-delegate tier savings plus local Ollama savings from <code>~/.local-model/usage.log</code>.</p></div>`;
  topBar.appendChild(createSegGroup(
    [
      { value: "24h", label: "24h" },
      { value: "7d", label: "7 days" },
      { value: "30d", label: "30 days" },
      { value: "all", label: "All" }
    ],
    range,
    onRangeChange,
    "Analytics time range"
  ));
  container.appendChild(topBar);

  // Hero KPI + Area Chart
  const hero = document.createElement("section");
  hero.className = "an-hero";
  const kpi = document.createElement("div");
  kpi.className = "an-kpi";
  kpi.innerHTML = `
    <div class="kpi-eyebrow">Estimated Saved (${range})</div>
    <div class="kpi-big">${fmtUsd(stats.totalSavedUsd)}</div>
    <div class="kpi-sub">${stats.totalRuns} delegated runs · ${stats.localSavings.calls} local Ollama calls</div>
    <div class="kpi-grid">
      <div class="kpi-mini"><span>Routing saved</span><strong>${fmtUsd(stats.routingSavedUsd)}</strong></div>
      <div class="kpi-mini"><span>Local Ollama saved</span><strong>${fmtUsd(stats.localSavings.estSavedUsd)}</strong></div>
      <div class="kpi-mini"><span>Frontier preserved</span><strong>${stats.frontierPreservedPct}%</strong></div>
      <div class="kpi-mini"><span>Routed tokens</span><strong>${fmtTokens(stats.totalTokens)}</strong></div>
    </div>
  `;
  const chartBox = document.createElement("div");
  chartBox.className = "an-chart";
  chartBox.innerHTML = `<div class="an-head"><h3>Routed Token Activity</h3><span class="an-sub">${stats.totalRuns ? "By target provider" : "Run tasks via cross-delegate to populate"}</span></div>${buildAreaChart(stats, catalog)}`;
  hero.append(kpi, chartBox);
  container.appendChild(hero);

  // Paced Quota Bars (configured providers only)
  container.appendChild(buildPacedLimits(quotaSnap, catalog, allowed));

  // Model breakdown
  const brk = document.createElement("section");
  brk.className = "an-card";
  brk.innerHTML = `<div class="an-head"><h3>Model Breakdown</h3><span class="an-sub">Share of routed tokens &amp; savings vs. hard frontier</span></div>`;
  if (!stats.breakdown.length) {
    brk.insertAdjacentHTML("beforeend", `<div class="empty-an">No cross-delegate runs logged yet in this window. Runs are recorded automatically via <code>node ~/.agent-workflow/stats.mjs log &lt;lead&gt; &lt;target&gt; &lt;tier&gt; &lt;model&gt;</code>.</div>`);
  } else {
    const tbl = document.createElement("div");
    tbl.className = "brk-list";
    const maxTok = Math.max(...stats.breakdown.map((b) => b.tokens), 1);
    for (const row of stats.breakdown) {
      const share = stats.totalTokens ? Math.round((row.tokens / stats.totalTokens) * 100) : 0;
      const color = PROVIDER_COLORS[row.provider] || PROVIDER_COLORS.ollama;
      tbl.insertAdjacentHTML("beforeend", `
        <div class="brk-row">
          <div class="brk-main">
            <span class="dot" style="background:${color}"></span>
            <span class="brk-model">${escHtml(row.model)}</span>
            <span class="brk-stats">${fmtUsd(row.savedUsd)} saved · ${share}% · ${fmtTokens(row.tokens)}</span>
          </div>
          <div class="brk-bar"><div style="width:${Math.max(3, (row.tokens / maxTok) * 100)}%;background:${color}"></div></div>
        </div>
      `);
    }
    brk.appendChild(tbl);
  }
  container.appendChild(brk);
}
