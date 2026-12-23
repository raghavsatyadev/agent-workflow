export const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function apiJson(url, opts) {
  const res = await fetch(url, opts);
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok || data?.ok === false) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function preserveFocus(fn) {
  const active = document.activeElement;
  const key = active?.dataset?.focusKey || null;
  const id = !key && active?.id ? active.id : null;
  fn();
  const next = key
    ? document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)
    : id ? document.getElementById(id) : null;
  if (next && typeof next.focus === "function" && !next.disabled) next.focus({ preventScroll: true });
}

export const OPTION_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "XHigh",
  max: "Max",
  ultrathink: "Ultrathink",
  false: "Off",
  true: "On"
};

export const PLAN_ITEMS = [
  { value: "windowed", label: "5h / Rolling limit" },
  { value: "none", label: "No 5h limit (API)" },
  { value: "unlimited", label: "Unlimited (Local GPU)" }
];

const CHEVRON_SVG = `<svg class="m3-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 7.75 10 12.25l4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK_SVG = `<svg class="m3-check" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5 8.2 14.2 15.5 6.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const INFO_SVG = `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M10 9.2v4.2M10 6.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

export function createInfoButton(label, tip, align = "center") {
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

export function closeAllMenus(except = null) {
  for (const el of document.querySelectorAll(".m3-select.open")) {
    if (el === except) continue;
    el.classList.remove("open");
    const btn = el.querySelector(".m3-select-btn");
    btn?.setAttribute("aria-expanded", "false");
    btn?.removeAttribute("aria-activedescendant");
    for (const opt of el.querySelectorAll(".m3-opt.focused")) opt.classList.remove("focused");
  }
}

document.addEventListener("click", (e) => { if (!e.target.closest(".m3-select")) closeAllMenus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllMenus(); });

export function initTheme(btnId) {
  const btn = document.getElementById(btnId);
  const sunSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`;
  const moonSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  const saved = localStorage.getItem("cd-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const apply = (mode) => {
    document.documentElement.dataset.theme = mode;
    const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";
    btn.innerHTML = mode === "dark" ? sunSvg : moonSvg;
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  apply(saved || (prefersDark ? "dark" : "light"));

  // The new theme is uncovered by a soft-edged circle that grows from the toggle; the circle is a CSS mask
  // animation on ::view-transition-new(root) driven by --vt-r (registered in ui.css).
  // Browsers without View Transitions, and reduced motion, swap at once.
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const REVEAL_MS = 1000;
  const REVEAL_FEATHER = 36;   // px width of the blurred seam between the two themes
  const GROW_TO = 0.10;        // first peak near the toggle
  const EASE_BACK = 0.02;      // how far it glides back before the sweep
  const GROW_END = 0.30;       // fraction of the run: grow 0-30%, ease back 30-55%, sweep 55-100%
  const BACK_END = 0.55;
  const revealEase = (n = 96) => {
    const out = (u) => Math.sin((u * Math.PI) / 2);
    const io = (u) => (1 - Math.cos(u * Math.PI)) / 2;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = i / n;
      const v = p < GROW_END ? GROW_TO * out(p / GROW_END)
        : p < BACK_END ? GROW_TO - EASE_BACK * io((p - GROW_END) / (BACK_END - GROW_END))
        : (GROW_TO - EASE_BACK) + (1 - GROW_TO + EASE_BACK) * io((p - BACK_END) / (1 - BACK_END));
      pts.push((i === n ? 1 : v).toFixed(4));
    }
    return `linear(${pts.join(",")})`;
  };
  let activeVt = null;
  let fallbackTimer = 0;

  const endSwitch = () => {
    activeVt = null;
    clearTimeout(fallbackTimer);
    root.classList.remove("theme-switching");
    const st = document.getElementById("vt-origin");
    if (st) st.remove();
  };

  const switchTheme = (next, x, y) => {
    clearTimeout(fallbackTimer);
    if (activeVt) {
      try { activeVt.skipTransition(); } catch (e) {}
      activeVt = null;
    }
    localStorage.setItem("cd-theme", next);

    if (!document.startViewTransition || reducedMotion.matches) {
      root.classList.remove("theme-switching");
      const stale = document.getElementById("vt-origin");
      if (stale) stale.remove();
      apply(next);
      return;
    }

    const viewH = Math.max(innerHeight, root.clientHeight);
    const viewW = Math.max(innerWidth, root.clientWidth);
    const radius = Math.ceil(Math.hypot(Math.max(x, viewW - x), Math.max(y, viewH - y)));
    const cx = Math.round(x);
    const cy = Math.round(y);
    let st = document.getElementById("vt-origin");
    if (!st) {
      st = document.createElement("style");
      st.id = "vt-origin";
      document.head.appendChild(st);
    }
    // A radial mask (not clip-path) so the light/dark seam is a soft, blurred band. --vt-r is a registered
    // <length> (ui.css), so the radius animates smoothly along revealEase.
    const end = radius + REVEAL_FEATHER;
    const grad = `radial-gradient(circle at ${cx}px ${cy}px,#000 calc(var(--vt-r) - ${REVEAL_FEATHER}px),transparent var(--vt-r))`;
    st.textContent = `@keyframes theme-reveal{from{--vt-r:0px}to{--vt-r:${end}px}}::view-transition-new(root){--vt-r:0px;-webkit-mask-image:${grad};mask-image:${grad};animation:theme-reveal ${REVEAL_MS}ms ${revealEase()} both}`;
    root.classList.add("theme-switching");

    // A transition that never starts (hidden tab) must not leave the toggle dead.
    let applied = false;
    const applyOnce = () => {
      if (applied) return;
      applied = true;
      clearTimeout(fallbackTimer);
      apply(next);
    };
    const vt = document.startViewTransition(applyOnce);
    activeVt = vt;
    fallbackTimer = setTimeout(() => {
      if (!applied && activeVt === vt) {
        applyOnce();
        endSwitch();
      }
    }, REVEAL_MS + 400);

    vt.finished.catch(() => {}).then(() => {
      // A newer switch owns the class and style now.
      if (activeVt === vt) endSwitch();
    });
  };

  btn.addEventListener("click", () => {
    const r = btn.getBoundingClientRect();
    switchTheme(root.dataset.theme === "dark" ? "light" : "dark", r.left + r.width / 2, r.top + r.height / 2);
  });
}

let selectSeq = 0;

export function createM3Select({ ariaLabel, items, value, onChange, focusKey }) {
  const uid = ++selectSeq;
  const wrap = document.createElement("div");
  wrap.className = "m3-select";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "m3-select-btn";
  btn.dataset.focusKey = focusKey || `select:${ariaLabel}`;
  btn.setAttribute("role", "combobox");
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", `m3-menu-${uid}`);
  btn.setAttribute("aria-label", ariaLabel);

  const labelEl = document.createElement("span");
  labelEl.className = "m3-select-label";
  const curIdx = Math.max(0, items.findIndex((i) => i.value === value));
  const cur = items.find((i) => i.value === value) || { value, label: value || items[0]?.label || "Select" };
  labelEl.textContent = cur.label;
  btn.append(labelEl);
  btn.insertAdjacentHTML("beforeend", CHEVRON_SVG);

  const menu = document.createElement("div");
  menu.id = `m3-menu-${uid}`;
  menu.className = "m3-menu";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", ariaLabel);

  let activeIdx = curIdx;
  const optEls = [];

  const setActive = (idx) => {
    if (!optEls.length) return;
    activeIdx = (idx + optEls.length) % optEls.length;
    optEls.forEach((el, i) => el.classList.toggle("focused", i === activeIdx));
    btn.setAttribute("aria-activedescendant", optEls[activeIdx].id);
    optEls[activeIdx].scrollIntoView?.({ block: "nearest" });
  };

  const openMenu = () => {
    closeAllMenus(wrap);
    wrap.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    setActive(curIdx);
  };

  const closeMenu = (restoreFocus = false) => {
    wrap.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    btn.removeAttribute("aria-activedescendant");
    optEls.forEach((el) => el.classList.remove("focused"));
    if (restoreFocus) btn.focus();
  };

  items.forEach((item, idx) => {
    const opt = document.createElement("button");
    opt.type = "button";
    opt.id = `m3-opt-${uid}-${idx}`;
    opt.tabIndex = -1;
    opt.className = "m3-opt";
    opt.setAttribute("role", "option");
    opt.setAttribute("aria-selected", String(item.value === cur.value));
    opt.innerHTML = `<span></span>${CHECK_SVG}`;
    opt.firstChild.textContent = item.label;
    opt.addEventListener("click", () => {
      closeMenu(true);
      onChange(item.value);
    });
    optEls.push(opt);
    menu.appendChild(opt);
  });

  btn.addEventListener("click", () => {
    if (wrap.classList.contains("open")) closeMenu(false);
    else openMenu();
  });

  btn.addEventListener("keydown", (e) => {
    const isOpen = wrap.classList.contains("open");
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) openMenu();
      else setActive(activeIdx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) openMenu();
      else setActive(activeIdx - 1);
    } else if (e.key === "Home" && isOpen) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && isOpen) {
      e.preventDefault();
      setActive(optEls.length - 1);
    } else if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if ((e.key === "Enter" || e.key === " ") && isOpen) {
      e.preventDefault();
      const chosen = items[activeIdx];
      closeMenu(true);
      if (chosen) onChange(chosen.value);
    }
  });

  wrap.append(btn, menu);
  return wrap;
}

export function createSegGroup(options, value, onChange, ariaLabel) {
  const group = document.createElement("div");
  group.className = "seg-group";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", ariaLabel);
  for (const opt of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "seg-btn";
    b.dataset.focusKey = `seg:${ariaLabel}:${opt.value}`;
    b.textContent = opt.label;
    b.setAttribute("aria-pressed", String(opt.value === value));
    b.addEventListener("click", () => onChange(opt.value));
    group.appendChild(b);
  }
  return group;
}

export function renderModelControls({ cfgObj, ariaPrefix, fallbackProvider, catalog, providerMeta, defaultTarget, onMutate }) {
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
      onMutate();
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
      onMutate();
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
      onMutate();
    }
  }));

  return box;
}

export function createTabGuard({ channelName, onLockChange, onRemoteConfig }) {
  const tabId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ch = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName) : null;
  let locked = false;
  const setLocked = (v) => { locked = v; onLockChange(v); };
  if (ch) {
    ch.onmessage = (e) => {
      const m = e.data || {};
      if (m.tabId === tabId) return;
      if (m.type === "tab-claim") setLocked(true);
      else if (m.type === "config-saved" && m.config) onRemoteConfig(m.config, locked, m.revision || null);
    };
    ch.postMessage({ type: "tab-claim", tabId });
  }
  return {
    isLocked: () => locked,
    claim: () => { setLocked(false); ch?.postMessage({ type: "tab-claim", tabId }); },
    broadcastConfig: (config, revision = null) => ch?.postMessage({ type: "config-saved", tabId, config, revision })
  };
}

export function renderConflictBanner(bannerEl, { onLoadLatest, onOverwrite }) {
  bannerEl.style.display = "block";
  bannerEl.innerHTML = `<span>Config changed on disk since this tab loaded. </span>`;
  const loadBtn = document.createElement("button");
  loadBtn.type = "button";
  loadBtn.className = "btn sm tonal";
  loadBtn.textContent = "Load latest";
  loadBtn.addEventListener("click", onLoadLatest);
  const overBtn = document.createElement("button");
  overBtn.type = "button";
  overBtn.className = "btn sm primary";
  overBtn.style.marginLeft = "8px";
  overBtn.textContent = "Overwrite with my edits";
  overBtn.addEventListener("click", onOverwrite);
  bannerEl.append(loadBtn, overBtn);
}
