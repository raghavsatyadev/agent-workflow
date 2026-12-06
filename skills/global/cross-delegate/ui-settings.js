import { createM3Select } from "/ui-components.js";

const INFO_SVG = `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M10 9.2v4.2M10 6.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

const GROUP_ICONS = {
  workflow: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 6h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7M14 4l2 2-2 2M14 16l2 2-2 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  guardrails: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.8 4.2 5.2v4.5c0 3.7 2.5 6.5 5.8 7.6 3.3-1.1 5.8-3.9 5.8-7.6V5.2L10 2.8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.6 10.1 9.3 11.8 12.8 8.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  local: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="4" y="4" width="12" height="12" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 10h5M10 7.5v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`
};

function createInfoButton(label, tip, align = "center") {
  const wrap = document.createElement("span");
  wrap.className = `info-wrap align-${align}`;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "info-btn";
  btn.setAttribute("aria-label", `About ${label}`);
  btn.innerHTML = INFO_SVG;

  const pop = document.createElement("span");
  pop.className = "info-tip";
  pop.setAttribute("role", "tooltip");
  pop.textContent = tip;

  wrap.append(btn, pop);
  return wrap;
}

function createSwitchRow({ label, tip, checked, onChange, align = "center" }) {
  const row = document.createElement("div");
  row.className = "setting-row";

  const left = document.createElement("div");
  left.className = "setting-label-wrap";
  const text = document.createElement("span");
  text.className = "setting-label";
  text.textContent = label;
  left.append(text, createInfoButton(label, tip, align));

  const sw = document.createElement("label");
  sw.className = "m3-switch";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = !!checked;
  input.setAttribute("aria-label", label);
  input.addEventListener("change", () => onChange(input.checked));
  sw.append(input);
  sw.insertAdjacentHTML("beforeend", `<span class="track"><span class="thumb"></span></span>`);

  row.append(left, sw);
  return row;
}

function createControlRow({ label, tip, controlEl, align = "center" }) {
  const row = document.createElement("div");
  row.className = "setting-row";

  const left = document.createElement("div");
  left.className = "setting-label-wrap";
  const text = document.createElement("span");
  text.className = "setting-label";
  text.textContent = label;
  left.append(text, createInfoButton(label, tip, align));

  const right = document.createElement("div");
  right.className = "setting-ctrl";
  right.appendChild(controlEl);

  row.append(left, right);
  return row;
}

function createGroupCard({ title, subtitle, icon, tone, rows }) {
  const card = document.createElement("div");
  card.className = `settings-card tone-${tone}`;

  const head = document.createElement("div");
  head.className = "settings-card-head";
  head.innerHTML = `
    <span class="settings-icon">${icon}</span>
    <div class="settings-titles">
      <h3>${title}</h3>
      <p>${subtitle}</p>
    </div>
  `;

  const body = document.createElement("div");
  body.className = "settings-rows";
  for (const r of rows) body.appendChild(r);

  card.append(head, body);
  return card;
}

export function renderGlobalSettings(container, { state, catalog, configPath, onMutate }) {
  container.innerHTML = "";
  const q = state.quota || (state.quota = {});
  const dm = state.decisionModel || (state.decisionModel = { backend: "local", model: "nimble:latest" });

  const grid = document.createElement("div");
  grid.className = "settings-grid";

  // 1. Workflow & Review
  grid.appendChild(createGroupCard({
    title: "Workflow & Review",
    subtitle: "How tasks route and verify across stages",
    icon: GROUP_ICONS.workflow,
    tone: "cobalt",
    activeEnergy: !!state.enabled,
    rows: [
      createSwitchRow({
        label: "Cross-delegate",
        tip: "Master switch for automatic cross-provider delegation. Turn off to keep every stage on your current lead model.",
        checked: state.enabled,
        align: "left",
        onChange: (v) => { state.enabled = v; onMutate(false); }
      }),
      createSwitchRow({
        label: "Auto review",
        tip: "Automatically send implemented diffs to the Reviewer stage before handing the result back to you.",
        checked: state.autoReview,
        align: "left",
        onChange: (v) => { state.autoReview = v; onMutate(false); }
      }),
      createSwitchRow({
        label: "Council review",
        tip: "Run a second independent reviewer model on Hard tasks to catch subtle architectural or edge-case bugs.",
        checked: state.councilReview,
        align: "left",
        onChange: (v) => { state.councilReview = v; onMutate(false); }
      }),
      createSwitchRow({
        label: "Skip unit-test TDD",
        tip: "Instruct implementers not to add new unit tests unless asked; verify via E2E, screenshot, or smoke checks instead.",
        checked: state.skipUnitTests,
        align: "left",
        onChange: (v) => { state.skipUnitTests = v; onMutate(false); }
      })
    ]
  }));

  // 2. Quota & Health Guardrails
  grid.appendChild(createGroupCard({
    title: "Quota & Health",
    subtitle: "Pacing thresholds and model failover",
    icon: GROUP_ICONS.guardrails,
    tone: "amber",
    rows: [
      createSwitchRow({
        label: "Pause via plan-keeper",
        tip: "When a provider hits its quota cap, save progress to PLAN.md and pause cleanly instead of silently switching providers.",
        checked: q.pauseWithPlanKeeper !== false,
        onChange: (v) => { q.pauseWithPlanKeeper = v; onMutate(false); }
      }),
      createControlRow({
        label: "Warn below",
        tip: "Remaining 5-hour or weekly quota percentage that triggers a low-quota warning before dispatching a delegate.",
        controlEl: createM3Select({
          ariaLabel: "Low quota threshold",
          items: [5, 10, 15, 20].map((v) => ({ value: String(v), label: `${v}%` })),
          value: String(q.minRemainingPct ?? 10),
          onChange: (v) => { q.minRemainingPct = Number(v); onMutate(true); }
        })
      }),
      createControlRow({
        label: "Unresponsive limit",
        tip: "Consecutive timeouts or errors before marking a model unhealthy and asking whether to route around it.",
        controlEl: createM3Select({
          ariaLabel: "Unresponsive failure limit",
          items: [1, 2, 3].map((v) => ({ value: String(v), label: `${v} ${v === 1 ? "fail" : "fails"}` })),
          value: String(q.maxConsecutiveFailures ?? 2),
          onChange: (v) => { q.maxConsecutiveFailures = Number(v); onMutate(false); }
        })
      }),
      createControlRow({
        label: "Handoff at",
        tip: "plan-keeper 5-hour usage percentage that tells working sessions to write a handoff to PLAN.md (PLAN_KEEPER_QUOTA_HANDOFF).",
        controlEl: createM3Select({
          ariaLabel: "plan-keeper handoff percentage",
          items: [80, 85, 90, 95].map((v) => ({ value: String(v), label: `${v}% used` })),
          value: String(q.handoffPct ?? 90),
          onChange: (v) => { q.handoffPct = Number(v); onMutate(false); }
        })
      }),
      createControlRow({
        label: "Final stop at",
        tip: "plan-keeper 5-hour usage percentage that forces a final wind-down before hitting 100% (PLAN_KEEPER_QUOTA_FINAL).",
        controlEl: createM3Select({
          ariaLabel: "plan-keeper final stop percentage",
          items: [90, 95, 98].map((v) => ({ value: String(v), label: `${v}% used` })),
          value: String(q.finalStopPct ?? 95),
          onChange: (v) => { q.finalStopPct = Number(v); onMutate(false); }
        })
      }),
      createControlRow({
        label: "Quota check",
        tip: "How plan-keeper refreshes stale usage when no statusline data exists (auto = desktop only, ask = always prompt, off = never).",
        controlEl: createM3Select({
          ariaLabel: "plan-keeper quota check mode",
          items: [
            { value: "auto", label: "Auto" },
            { value: "ask", label: "Always ask" },
            { value: "off", label: "Off" }
          ],
          value: q.quotaCheckMode || "auto",
          onChange: (v) => { q.quotaCheckMode = v; onMutate(false); }
        })
      })
    ]
  }));

  // 3. Local Decision Model (local-model skill)
  const localRows = [
    createControlRow({
      label: "Backend",
      tip: "Where local-model utilities (lm-ask, lm-rank, lm-diffcheck, tool-guard) run. Syncs directly to ~/.local-model/backend.",
      align: "right",
      controlEl: createM3Select({
        ariaLabel: "Decision model backend",
        items: [{ value: "local", label: "Local (Ollama)" }, { value: "jev", label: "TypeSafe Jev" }],
        value: dm.backend || "local",
        onChange: (v) => { dm.backend = v; onMutate(false); }
      })
    })
  ];

  if (dm.backend !== "jev") {
    const olModels = (catalog?.ollama?.models || []).map((m) => ({ value: m.id, label: m.label }));
    if (dm.model && !olModels.some((m) => m.value === dm.model)) {
      olModels.unshift({ value: dm.model, label: dm.model });
    }
    localRows.push(createControlRow({
      label: "Model",
      tip: "Local Ollama model used for log verdicts, search ranking, and diff checks. Syncs to ~/.local-model/model.",
      align: "right",
      controlEl: createM3Select({
        ariaLabel: "Local decision model",
        items: olModels,
        value: dm.model || "nimble:latest",
        onChange: (v) => { dm.model = v; onMutate(false); }
      })
    }));
  }

  localRows.push(
    createSwitchRow({
      label: "Output compression",
      tip: "Compress long Bash/build/test output via lm-gate before the agent reads it. Full output is still saved in ~/.local-model/gate/.",
      checked: dm.gateEnabled !== false,
      align: "right",
      onChange: (v) => { dm.gateEnabled = v; onMutate(false); }
    }),
    createControlRow({
      label: "Session warning",
      tip: "Warn via session-size hook when conversation context exceeds this token budget so unrelated tasks move to a fresh session.",
      align: "right",
      controlEl: createM3Select({
        ariaLabel: "Session size warning threshold",
        items: [
          { value: "100000", label: "100k tokens" },
          { value: "150000", label: "150k tokens" },
          { value: "200000", label: "200k tokens" },
          { value: "0", label: "Off" }
        ],
        value: String(dm.sessionThreshold ?? 100000),
        onChange: (v) => { dm.sessionThreshold = Number(v); onMutate(false); }
      })
    })
  );

  grid.appendChild(createGroupCard({
    title: "Local Decision Model",
    subtitle: "Powers local-model (lm-ask, hooks & ranking)",
    icon: GROUP_ICONS.local,
    tone: "slate",
    rows: localRows
  }));

  const foot = document.createElement("div");
  foot.className = "settings-foot";
  foot.innerHTML = `<span>Synced to <code>${configPath || "~/.agents/cross-delegate.json"}</code>, <code>~/.plan-keeper.env</code> &amp; <code>~/.local-model/</code></span>`;

  container.append(grid, foot);
}
