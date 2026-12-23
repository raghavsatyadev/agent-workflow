const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LIVE = location.protocol.startsWith("http") && TOKEN !== "__FLOW_" + "TOKEN__";
const api = async (method, body = {}) => {
  const res = await fetch(`/api/${method}`, { method: "POST", headers: { "content-type": "application/json", "x-flow-token": TOKEN }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
};
const media = (path) => `/media?token=${TOKEN}&path=${encodeURIComponent(path)}`;
const toast = (msg, bad) => { const t = Object.assign(document.createElement("div"), { className: "toast" + (bad ? " bad" : ""), textContent: msg }); document.body.append(t); setTimeout(() => t.remove(), bad ? 7000 : 3200); };
const guard = () => { if (!LIVE) { toast("Not connected — start Flow Studio first.", true); return false; } return true; };

// Prices Flow quotes on a Pro plan, x1 take.
// Omni 1.2 Flash (Flow's default since 2026-11-21) takes any length from 3 to 15 s: 720p is 3 credits a second up to 10 s,
// then 6 a second; 360p a third of that. Quotes read from Flow's own settings popover.
const omni12 = (res, d) => (res === "360p" ? (d <= 10 ? d : 10 + 2 * (d - 10)) : d <= 10 ? 3 * d : 30 + 6 * (d - 10));
const VIDEO_COST = { "Omni 1.2 Flash": omni12, "Veo 3.1 - Lite": 10 };
const blank = () => ({ prompt: "", technique: "", chain: false, match: false, first: null, last: null, refs: [] });
const DEFAULTS = {
  tab: "cast",
  frames: { project: "MyFilm", aspect: "16:9", variants: 1, engine: "exact", scenes: [blank()] },
  shots: { project: "MyFilm", model: "Omni 1.2 Flash", aspect: "16:9", duration: 8, resolution: "720p", variants: 1, quality: "original", max: 25, scenes: [blank()] },
  narrate: { project: "MyFilm", engine: "kokoro", kokoroVoice: "am_michael", speed: 100, geminiVoice: "Charon", text: "", style: "" },
  cut: { project: "MyFilm", music: null, voiceover: null, hold: true, clips: [] },
  captions: { video: null, style: "bold", position: "bottom", size: 100, colors: {}, text: "" },
};
const S = Object.assign(structuredClone(DEFAULTS), JSON.parse(localStorage.getItem("flow-studio-v2") || "{}"));
const save = () => localStorage.setItem("flow-studio-v2", JSON.stringify(S));
if (!["kokoro", "gemini"].includes(S.narrate.engine)) S.narrate.engine = "kokoro"; // the computer-voice engine is gone
if (!VIDEO_COST[S.shots.model]) S.shots.model = DEFAULTS.shots.model; // Omni 1.1, Veo Fast and Veo Quality left Flow on 2026-12-05
let TECH = [], VOICES = { kokoro: [], gemini: [] }, CAST = [], LIB = [], GAL = [], castImage = null, pickTarget = null, busy = false;

/* ---------- tabs ---------- */
function showTab(name) {
  S.tab = name; save();
  $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  $$(".panel").forEach((p) => p.classList.toggle("on", p.dataset.panel === name));
  // Each tab shows the files it can use. Voice has its own narration list and Library its own Flow list, so the
  // gallery would only be in the way there.
  $("#galCard").hidden = !GALLERY_KINDS[name];
  if (name === "captions" && LIVE && S.captions.video && capFor !== S.captions.video.path) capListen();
  else if (name === "captions" && LIVE) capReady();
  if (GAL.length) renderGallery();
  estimate();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) showTab(b.dataset.tab); });
// A link can open a tab directly, e.g. http://127.0.0.1:8787/#captions.
const hashTab = () => { const t = location.hash.slice(1); return $(`#tabs button[data-tab="${CSS.escape(t)}"]`) ? t : null; };
addEventListener("hashchange", () => { const t = hashTab(); if (t) showTab(t); });

/* ---------- segmented controls ---------- */
// Omni 1.2 takes any second from 3 to 15; these are the useful steps. Off for Veo, which has no length setting.
const DURATIONS = [4, 6, 8, 10, 12, 15];
// Flow's 14 image shapes (December 2026), named as Flow names them. All but the first five need Nano Banana 3 (the default) or 2.1,
// which is the model stills use anyway.
const FRAME_SHAPES = [["16:9", "Widescreen"], ["9:16", "Stories"], ["1:1", "Profile"], ["4:3", "TV"], ["3:4", "Portrait"], ["3:2", "Photo"], ["2:3", "Poster"], ["5:4", "Print"], ["4:5", "Social"], ["21:9", "Cinematic"], ["4:1", "Panoramic"], ["1:4", "Tall banner"], ["8:1", "Wide banner"], ["1:8", "Skyscraper"]];
const SEGS = {
  f_variants: { get: () => S.frames.variants, set: (v) => (S.frames.variants = +v), opts: [1, 2, 3, 4] },
  f_engine: { get: () => S.frames.engine, set: (v) => (S.frames.engine = v), opts: ["exact", "agent"], labels: { exact: "One by one", agent: "Flow agent · all at once" } },
  s_aspect: { get: () => S.shots.aspect, set: (v) => (S.shots.aspect = v), opts: ["16:9", "9:16"] },
  s_duration: { get: () => S.shots.duration, set: (v) => (S.shots.duration = +v), opts: DURATIONS },
  s_resolution: { get: () => S.shots.resolution, set: (v) => (S.shots.resolution = v), opts: ["360p", "720p"] },
  s_quality: { get: () => S.shots.quality, set: (v) => (S.shots.quality = v), opts: ["original", "upscaled"], labels: { original: "720p", upscaled: "1080p" } },
  s_variants: { get: () => S.shots.variants, set: (v) => (S.shots.variants = +v), opts: [1, 2, 3, 4] },
  cap_pos: { get: () => (typeof S.captions.position === "string" ? S.captions.position : ""), set: (v) => { S.captions.position = v; capPreviewSoon(); }, opts: ["bottom", "middle", "top"], labels: { bottom: "Bottom", middle: "Middle", top: "Top" } },
  cap_letters: { get: () => capLetters(S.captions.style), set: (v) => { (S.captions.letters ??= {})[S.captions.style] = v; capPreviewSoon(); }, opts: ["as_said", "capitals", "lowercase"], labels: { as_said: "Normal", capitals: "CAPS", lowercase: "lower" } },
  n_engine: { get: () => S.narrate.engine, set: (v) => (S.narrate.engine = v), opts: ["kokoro", "gemini"], labels: { kokoro: "Kokoro", gemini: "Google AI Studio" } },
};
function renderSegs() {
  for (const [key, cfg] of Object.entries(SEGS)) {
    const host = $(`[data-seg="${key}"]`); if (!host) continue;
    const omni = S.shots.model.startsWith("Omni");
    const off = (key === "s_duration" || key === "s_resolution") && !omni;
    host.innerHTML = cfg.opts.map((o) => `<button type="button" data-v="${o}" class="${String(cfg.get()) === String(o) ? "on" : ""}" ${off ? "disabled" : ""}>${cfg.labels?.[o] ?? o}</button>`).join("");
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-seg] button"); if (!b || b.disabled) return;
  SEGS[b.parentElement.dataset.seg].set(b.dataset.v);
  renderAll();
});

/* ---------- slots (frames / references / audio) ---------- */
function slotHtml(kind, i, val, label) {
  const name = val ? (val.asset ?? val.name) : "";
  const pic = val?.path && /\.(jpe?g|png|webp|gif)$/i.test(val.path);
  return `<div class="slot" data-slot="${kind}" data-i="${i}">${pic ? `<img src="${media(val.path)}">` : ""}
    ${val ? `<button class="x" data-clear="${kind}" data-i="${i}">×</button><span class="tag">${esc(name)}</span>`
          : `<span>${label}</span><span class="two"><button type="button" data-src="upload">Upload</button><button type="button" data-src="flow">${/music|voiceover/.test(kind) ? "My narrations" : "From Flow"}</button></span>`}</div>`;
}
function setSlot(kind, idx, val) {
  if (kind === "capvideo") return void setCapVideo(val);
  if (kind === "cast") castImage = val;
  else if (kind === "music" || kind === "voiceover") S.cut[kind] = val;
  else if (kind === "clip") { (S.cut.clips ??= []); if (val) S.cut.clips.push(val); }
  else if (kind.startsWith("ref")) { const [, group, i, j] = kind.split(":"); const sc = S[group].scenes[+i]; val ? (sc.refs[+j] = val) : sc.refs.splice(+j, 1); }
  else { const [, group, i] = kind.split(":"); S[group].scenes[+i][kind.startsWith("first") ? "first" : "last"] = val; }
  save(); renderAll();
}
document.addEventListener("click", (e) => {
  const clear = e.target.closest("[data-clear]");
  if (clear) { e.stopPropagation(); return setSlot(clear.dataset.clear, clear.dataset.i, null); }
  const slot = e.target.closest("[data-slot]"), src = e.target.closest("[data-src]");
  if (slot && src) {
    pickTarget = { kind: slot.dataset.slot, i: slot.dataset.i };
    const audio = /music|voiceover/.test(slot.dataset.slot);
    if (src.dataset.src === "flow") openPicker(audio);
    else { $("#file").accept = audio ? "audio/*" : "image/*"; $("#file").click(); }
  }
});
$("#file").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f || !pickTarget || !guard()) return;
  try {
    const res = await fetch(`/api/upload?name=${encodeURIComponent(f.name)}`, { method: "POST", headers: { "x-flow-token": TOKEN }, body: f });
    const data = await res.json(); if (!res.ok) throw new Error(data.error);
    setSlot(pickTarget.kind, pickTarget.i, { path: data.path, name: f.name });
  } catch (err) { toast(err.message, true); }
});
async function openPicker(audioOnly) {
  $("#picker h2").textContent = "Pick from Flow"; $("#picker p.empty").textContent = "Media already in the open Flow project.";
  $("#pickList").innerHTML = `<p class="empty">Reading your Flow project…</p>`; picker.showModal();
  if (audioOnly) {
    $("#picker h2").textContent = "Pick a narration"; $("#picker p.empty").textContent = `Narrations saved on ${PLACE.computer}. To use music, upload it instead.`;
    try {
      const { projects } = await api("outputs");
      const takes = projects.flatMap((p) => p.files.filter((f) => f.kind === "audio").map((f) => ({ path: f.path, name: `${p.name} / ${f.name}`, mtime: f.mtime }))).sort((a, b) => b.mtime - a.mtime);
      $("#pickList").innerHTML = takes.map((t) => `<button data-audio="${esc(t.path)}" data-name="${esc(t.name)}"><span>${esc(t.name)}</span><em>audio</em></button>`).join("") || `<p class="empty">No narrations saved yet — record one in the Voice tab.</p>`;
    } catch (err) { $("#pickList").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; }
    return;
  }
  try {
    if (!LIB.length) LIB = await api("assets");
    $("#pickList").innerHTML = LIB.map((a, n) => `<button data-n="${n}"><span>${esc(a.name)}</span><em>${a.kind}</em></button>`).join("") || `<p class="empty">Nothing in the project yet.</p>`;
  } catch (err) { $("#pickList").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; }
}
$("#pickList").addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (!b) return; setSlot(pickTarget.kind, pickTarget.i, { asset: LIB[+b.dataset.n].name }); picker.close(); });

/* ---------- cast ---------- */
function renderCast() {
  $("#castList").innerHTML = CAST.length
    ? CAST.map((c) => `<div class="cast-card"><img src="${media(c.portrait ?? "")}" onerror="this.style.visibility='hidden'"><div class="grow"><b>${esc(c.name)}</b><span class="empty">use in a frame or shot as a reference</span></div>
        <button class="btn small ghost" data-castuse="${esc(c.name)}">Use</button><button class="btn small ghost" data-castedit="${esc(c.name)}">Edit</button></div>`).join("")
    : `<p class="empty">No characters yet — describe one below and Flow will draw it.</p>`;
  const slot = $('[data-slot="cast"]'); if (slot) slot.outerHTML = slotHtml("cast", 0, castImage, "Picture instead of a description");
  $("#castVoice").innerHTML = `<option value="">No voice</option>` + (VOICES.gemini ?? []).map((v) => `<option value="${v.name}">${v.name} — ${v.description}</option>`).join("");
}
$("#castList").addEventListener("click", async (e) => {
  const use = e.target.closest("[data-castuse]"), edit = e.target.closest("[data-castedit]");
  if (use) {
    const group = S.tab === "shots" ? "shots" : "frames";
    const sc = S[group].scenes[0];
    if (sc.refs.length >= 3) return toast("Scene 1 already has 3 references.", true);
    sc.refs.push({ asset: use.dataset.castuse }); save(); renderAll();
    return toast(`${use.dataset.castuse} added to ${group === "shots" ? "shot" : "frame"} 1`);
  }
  if (edit) {
    const change = prompt(`What should change about ${edit.dataset.castedit}?`, "Add white gloves on both hands, keep everything else identical");
    if (!change || !guard()) return;
    toast("Flow is redrawing the character…");
    try { const out = await api("character_edit", { name: edit.dataset.castedit, change }); toast(`${out.name} updated`); CAST = await loadCast(); renderCast(); }
    catch (err) { toast(err.message, true); }
  }
});
async function loadCast() {
  const names = await api("characters");
  const outs = await api("outputs").catch(() => ({ projects: [] }));
  const cast = outs.projects.find((p) => p.name === "_cast");
  return names.map((c) => ({ ...c, portrait: cast?.files.find((f) => f.name.toLowerCase().startsWith(c.name.toLowerCase().replace(/[^\w.-]+/g, "_").slice(0, 8)))?.path }));
}
$("#castReload").onclick = async () => { if (!guard()) return; try { CAST = await loadCast(); renderCast(); toast(`${CAST.length} character(s)`); } catch (err) { toast(err.message, true); } };
$("#castCreate").onclick = async () => {
  if (!guard()) return;
  const name = $("#castName").value.trim(), look = $("#castLook").value.trim();
  if (!name) return toast("Give the character a name.", true);
  if (!look && !castImage) return toast("Describe them, or attach a picture.", true);
  const b = $("#castCreate"); b.disabled = true; b.textContent = "Drawing…";
  $("#castInfo").textContent = "Flow is drawing the portrait and saving the character…";
  try {
    const out = await api("character", { name, describe: look || undefined, image: castImage ? (castImage.asset ? `asset:${castImage.asset}` : castImage.path) : undefined, personality: $("#castMood").value.trim() || undefined, voice: $("#castVoice").value || undefined });
    $("#castInfo").innerHTML = `Created <b>${esc(out.name)}</b>.${out.portrait ? `<br><img class="out" style="max-width:220px;margin-top:10px;border-radius:12px" src="${media(out.portrait)}">` : ""}`;
    castImage = null; $("#castName").value = ""; $("#castLook").value = ""; $("#castMood").value = "";
    CAST = await loadCast(); renderCast();
  } catch (err) { $("#castInfo").textContent = err.message; toast(err.message, true); }
  b.disabled = false; b.textContent = "Create character";
};

/* ---------- scene cards (frames + shots) ---------- */
function sceneCards(group) {
  const video = group === "shots", list = S[group].scenes;
  const cats = { camera: "Camera", product: "Product", transition: "Transitions (need first + last frame)", image: "Image commands" };
  return list.map((sc, i) => {
    const t = TECH.find((x) => x.id === sc.technique);
    return `<div class="card scene" data-group="${group}" data-i="${i}"><div class="no">${String(i + 1).padStart(2, "0")}</div>
      <label class="f">${video ? "What happens in this shot" : "What this frame shows"}</label>
      <textarea data-k="prompt" placeholder="${video ? "The wall cracks and collapses into steps, he climbs them" : "He stands on a path facing a huge stone wall, overcast sky"}">${esc(sc.prompt)}</textarea>
      <label class="f">Film technique</label>
      <select data-k="technique"><option value="">None</option>${Object.entries(cats).map(([c, l]) => `<optgroup label="${l}">${TECH.filter((x) => x.category === c).map((x) => `<option value="${x.id}" ${x.id === sc.technique ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("")}</select>
      ${t ? `<div class="phrase">${t.needs ? `<b>Needs: ${esc(t.needs)}.</b> ` : ""}Adds: “${esc(t.phrase)}”</div>` : ""}
      ${video ? `<label class="f">Frames (first → last)</label><div class="slots">${sc.chain ? `<div class="slot" style="cursor:default"><span class="tag">↳ last frame of shot ${i}</span></div>` : slotHtml(`first:${group}:${i}`, i, sc.first, "First frame")}${slotHtml(`last:${group}:${i}`, i, sc.last, "Last frame")}</div>` : ""}
      <label class="f">References (character, product — max 3)</label>
      <div class="slots">${sc.refs.map((r, j) => slotHtml(`ref:${group}:${i}:${j}`, `${i}:${j}`, r, "")).join("")}${sc.refs.length < 3 ? slotHtml(`ref:${group}:${i}:${sc.refs.length}`, `${i}:${sc.refs.length}`, null, "Reference") : ""}</div>
      ${i > 0 && video ? `<label class="check"><input type="checkbox" data-k="chain" ${sc.chain ? "checked" : ""}>Continue from shot ${i} (seamless stitch)</label>` : ""}
      ${i > 0 && !video ? `<label class="check"><input type="checkbox" data-k="match" ${sc.match ? "checked" : ""}>Match previous frame (same character drawing, palette and style)</label>` : ""}
      <div class="bar"><button class="btn small ghost" data-act="up">↑</button><button class="btn small ghost" data-act="down">↓</button><button class="btn small ghost" data-act="dup">Duplicate</button><button class="btn small ghost" data-act="del">Delete</button></div></div>`;
  }).join("");
}
function renderScenes() {
  $("#f_scenes").innerHTML = sceneCards("frames");
  $("#s_scenes").innerHTML = sceneCards("shots");
  $("#f_count").textContent = `${S.frames.scenes.length} frame${S.frames.scenes.length > 1 ? "s" : ""}`;
  $("#s_count").textContent = `${S.shots.scenes.length} shot${S.shots.scenes.length > 1 ? "s" : ""}`;
  $("#f_engineNote").textContent = S.frames.engine === "agent"
    ? "Flow's agent renders every frame at once (about a minute for 30) and rewrites each prompt itself. No references, no frame matching."
    : "Each frame runs on its own with your exact prompt, references and matching — about a minute each.";
}
document.addEventListener("input", (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const card = e.target.closest(".scene"); if (!card) return;
  const sc = S[card.dataset.group].scenes[+card.dataset.i];
  sc[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
  if (k === "chain" && sc.chain) sc.first = null;
  save(); if (k !== "prompt") renderAll(); else estimate();
});
document.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]"); if (!act) return;
  const card = act.closest(".scene"), group = card.dataset.group, i = +card.dataset.i, L = S[group].scenes;
  if (act.dataset.act === "del") L.length > 1 ? L.splice(i, 1) : (L[0] = blank());
  if (act.dataset.act === "dup") L.splice(i + 1, 0, structuredClone(L[i]));
  if (act.dataset.act === "up" && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
  if (act.dataset.act === "down" && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
  L[0].chain = false; L[0].match = false; save(); renderAll();
});
document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]"); if (!add) return;
  S[add.dataset.add].scenes.push(blank()); save(); renderAll();
});
/* script splitter */
function splitScript(text) {
  const label = /^\s*(?:#\s*\d+|(?:scene|shot|clip|frame|image)\s*\d+|\d+)\s*[.):\-–—]*\s*/i;
  const lines = text.replace(/\r/g, "").split("\n");
  const numbered = lines.filter((l) => label.test(l) && /^\s*(?:#|scene|shot|clip|frame|image|\d)/i.test(l)).length >= 2;
  const out = []; let cur = [];
  const flush = () => { const t = cur.join(" ").replace(/\s+/g, " ").trim(); if (t) out.push(t); cur = []; };
  for (const line of lines) { if (numbered ? label.test(line) : !line.trim()) flush(); if (line.trim()) cur.push(numbered ? line.replace(label, "") : line.trim()); }
  flush(); return out;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-split]"); if (!b) return;
  const [group, mode] = b.dataset.split.split("-");
  const parts = splitScript($("#f_script").value);
  if (!parts.length) return toast("Paste a script first.", true);
  const made = parts.map((prompt) => ({ ...blank(), prompt }));
  const keep = mode === "append" ? S[group].scenes.filter((x) => x.prompt.trim()) : [];
  S[group].scenes = [...keep, ...made].slice(0, 100); save(); renderAll();
  toast(`${parts.length} frame(s) created`);
});

/* ---------- narrate ---------- */
// Each engine keeps its own voice choice, so switching engines and back never loses the pick.
const VOICE_KEY = { kokoro: "kokoroVoice", gemini: "geminiVoice" };
const pickedVoice = () => S.narrate[VOICE_KEY[S.narrate.engine]] ?? (S.narrate.engine === "kokoro" ? "am_michael" : undefined);
function renderNarrate() {
  const eng = S.narrate.engine, kokoro = eng === "kokoro";
  const list = (VOICES[eng] ?? []);
  const picked = pickedVoice();
  $("#n_voice").innerHTML = list.map((v) => `<option value="${v.name}" ${v.name === picked ? "selected" : ""}>${v.label ?? v.name} — ${v.description}</option>`).join("") || `<option value="">No voices found</option>`;
  $("#n_styleWrap").style.display = eng === "gemini" ? "" : "none";
  $("#n_speedWrap").style.display = kokoro ? "" : "none";
  $("#n_speed").value = S.narrate.speed ?? 100;
  $("#n_speedOut").textContent = `${((S.narrate.speed ?? 100) / 100).toFixed(2)}×`;
  $("#n_engineNote").innerHTML = kokoro
    ? `A free voice that runs on ${PLACE.computer}: no key, no daily limit, any length. ` +
      (VOICES.kokoro_ready ? "Ready." : `The first take downloads it once (${VOICES.kokoro_mb ?? 326} MB, about a minute).`)
    : VOICES.gemini_ready
    ? "Google's own text-to-speech — the same voices Flow uses, free on the AI Studio tier with a daily limit, and no Flow credits. If the limit runs out, the take is recorded with Kokoro."
    : `<b>Needs a free key.</b> Get one at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> and paste it below. Same voices as Flow, free, no length limit.`;
  $("#n_keyWrap").hidden = eng !== "gemini";
  $("#n_keyStatus").innerHTML = VOICES.gemini_ready
    ? `A key is saved on ${PLACE.computer}. Paste a new one only to replace it.`
    : `Paste it here, not into a chat — it's saved only on ${PLACE.computer} and checked with Google first.`;
  const words = $("#n_text").value.trim().split(/\s+/).filter(Boolean).length;
  const secs = Math.ceil(words / 2.5 / (kokoro ? (S.narrate.speed ?? 100) / 100 : 1));
  $("#n_fit").textContent = words ? `${words} words ≈ ${secs}s of speech. No length limit, no credits.` : "";
}
$("#n_text").addEventListener("input", () => { S.narrate.text = $("#n_text").value; save(); renderNarrate(); });
$("#n_voice").addEventListener("change", () => { S.narrate[VOICE_KEY[S.narrate.engine]] = $("#n_voice").value; save(); });
$("#n_speed").addEventListener("input", () => { S.narrate.speed = +$("#n_speed").value; save(); renderNarrate(); });
$("#n_style").addEventListener("input", () => { S.narrate.style = $("#n_style").value; save(); });
$("#n_go").onclick = async () => {
  if (!guard()) return;
  const text = $("#n_text").value.trim(); if (!text) return toast("Write the line first.", true);
  const eng = S.narrate.engine;
  const voice = pickedVoice() || undefined;
  const b = $("#n_go"); b.disabled = true; b.textContent = eng === "kokoro" && !VOICES.kokoro_ready ? "Getting Kokoro (one time only)…" : "Recording…";
  try {
    const out = await api("narrate", {
      project: $("#n_project").value.trim() || S.narrate.project, text, voice, engine: eng,
      speed: eng === "kokoro" ? (S.narrate.speed ?? 100) / 100 : undefined,
      style: eng === "gemini" ? $("#n_style").value.trim() || undefined : undefined,
    });
    if (eng === "kokoro") VOICES.kokoro_ready = true;
    {
      $("#n_out").innerHTML = `<audio controls src="${media(out.output)}&t=${Date.now()}"></audio>${out.note ? `<p class="empty" style="margin-top:8px;color:var(--warn)">${esc(out.note)}</p>` : ""}<p class="empty" style="margin-top:8px">${out.duration.toFixed(1)}s · ${esc(out.voice)} · free · ${esc(out.output)}</p>
        <div class="rowbtns"><button class="btn small" data-usevo="${esc(out.output)}">Use in Cut</button></div>`;
      loadGallery();
    }
  } catch (err) { $("#n_out").innerHTML = `<p class="empty" style="color:var(--bad);white-space:pre-wrap">${esc(err.message)}</p>`; toast(err.message, true); }
  b.disabled = false; b.textContent = "Record take";
};

$("#n_out").addEventListener("click", (e) => {
  const u = e.target.closest("[data-usevo]"); if (!u) return;
  S.cut.voiceover = { path: u.dataset.usevo, name: u.dataset.usevo.split(/[\\/]/).pop() };
  save(); renderAll(); showTab("cut"); toast("Narration loaded into Cut");
});

/* ---------- restyle ---------- */
$("#e_load").onclick = async () => {
  if (!guard()) return;
  const b = $("#e_load"); b.disabled = true; b.textContent = "Reading…";
  try { const vids = await api("assets", { kind: "video" }); $("#e_asset").innerHTML = vids.map((v) => `<option>${esc(v.name)}</option>`).join("") || `<option value="">No clips in the project</option>`; }
  catch (err) { toast(err.message, true); }
  b.disabled = false; b.textContent = "Reload clips";
};
$("#e_go").onclick = async () => {
  if (!guard()) return;
  const asset = $("#e_asset").value, change = $("#e_change").value.trim();
  if (!asset) return toast("Load and pick a clip first.", true);
  if (!change) return toast("Describe what to change.", true);
  if (!confirm("Flow gives no price before an edit. A 4-second clip cost 20 credits when measured. Continue?")) return;
  try { await api("edit", { project: $("#e_project").value.trim() || "MyFilm", asset, prompt: change, acknowledge_cost: true }); $("#e_info").textContent = "Queued — watch the Monitor."; poll(); }
  catch (err) { $("#e_info").textContent = err.message; toast(err.message, true); }
};

/* ---------- carry on from a clip ---------- */
$("#k_mode").onchange = () => ($("#k_castwrap").style.display = $("#k_mode").value === "likeness" ? "" : "none");
$("#k_load").onclick = async () => {
  if (!guard()) return;
  const b = $("#k_load"); b.disabled = true; b.textContent = "Reading…";
  try { const vids = await api("assets", { kind: "video" }); $("#k_asset").innerHTML = vids.map((v) => `<option>${esc(v.name)}</option>`).join("") || `<option value="">No clips in the project</option>`; }
  catch (err) { toast(err.message, true); }
  b.disabled = false; b.textContent = "Reload clips";
};
$("#k_go").onclick = async () => {
  if (!guard()) return;
  const asset = $("#k_asset").value, prompt = $("#k_prompt").value.trim(), mode = $("#k_mode").value;
  if (!asset) return toast("Load and pick a clip first.", true);
  if (!prompt) return toast("Say what happens in the new clip.", true);
  if (!confirm("Flow gives no price before this one. At its current rates a 10-second clip is about 30 credits at 720p. Continue?")) return;
  const cast = $("#k_cast").value.trim();
  try {
    await api("continue_shot", {
      project: $("#k_project").value.trim() || "MyFilm",
      from_asset: asset,
      prompt,
      mode,
      attach: mode === "likeness" && cast ? [cast] : undefined,
      acknowledge_cost: true,
    });
    $("#k_info").textContent = "Queued — watch the Monitor.";
    poll();
  } catch (err) { $("#k_info").textContent = err.message; toast(err.message, true); }
};

$("#n_keysave").onclick = async () => {
  const key = $("#n_key").value.trim(); if (!key) return toast("Paste your key first.", true);
  if (!guard()) return;
  const b = $("#n_keysave"); b.disabled = true; b.textContent = "Checking…";
  try {
    const out = await api("set_key", { key });
    $("#n_key").value = "";
    VOICES = await api("voices");
    renderNarrate();
    $("#n_keyStatus").textContent = `Saved — Google accepted it (ends in …${out.ending}). Google voices are ready.`;
    toast("Key saved");
  } catch (err) { $("#n_keyStatus").innerHTML = `<span style="color:var(--bad)">${esc(err.message)}</span>`; }
  b.disabled = false; b.textContent = "Save key";
};

