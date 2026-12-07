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
    el.querySelector(".m3-select-btn")?.setAttribute("aria-expanded", "false");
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
  btn.addEventListener("click", (e) => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("cd-theme", next);
    if (!document.startViewTransition) {
      apply(next);
      return;
    }
    const r = btn.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    const viewW = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const viewH = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const endR = Math.ceil(Math.hypot(Math.max(x, viewW - x), Math.max(y, viewH - y)));
    let st = document.getElementById("vt-origin");
    if (!st) {
      st = document.createElement("style");
      st.id = "vt-origin";
      document.head.appendChild(st);
    }
    st.textContent = `@keyframes cd-theme-reveal{from{clip-path:circle(0px at ${x}px ${y}px)}to{clip-path:circle(${endR}px at ${x}px ${y}px)}}::view-transition-new(root){clip-path:circle(0px at ${x}px ${y}px);animation:cd-theme-reveal 500ms cubic-bezier(0.4,0,0.2,1) both}`;
    const vt = document.startViewTransition(() => apply(next));
    vt.finished.catch(() => {}).then(() => { const el = document.getElementById("vt-origin"); if (el) el.remove(); });
  });
}

export function createM3Select({ ariaLabel, items, value, onChange }) {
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

export function createSegGroup(options, value, onChange, ariaLabel) {
  const group = document.createElement("div");
  group.className = "seg-group";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", ariaLabel);
  for (const opt of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "seg-btn";
    b.textContent = opt.label;
    b.setAttribute("aria-pressed", String(opt.value === value));
    b.addEventListener("click", () => onChange(opt.value));
    group.appendChild(b);
  }
  return group;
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
      else if (m.type === "config-saved" && m.config) onRemoteConfig(m.config, locked);
    };
    ch.postMessage({ type: "tab-claim", tabId });
  }
  return {
    isLocked: () => locked,
    claim: () => { setLocked(false); ch?.postMessage({ type: "tab-claim", tabId }); },
    broadcastConfig: (config) => ch?.postMessage({ type: "config-saved", tabId, config })
  };
}
