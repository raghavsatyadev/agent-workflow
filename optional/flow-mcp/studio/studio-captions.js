/* ---------- cut ---------- */
function renderClips() {
  const list = S.cut.clips ?? [];
  $("#c_clips").innerHTML = list.map((c, i) => `<div class="cliprow"><b>${i + 1}</b><span title="${esc(c.path)}">${esc(c.name)}</span><button type="button" data-clipdel="${i}" aria-label="Remove ${esc(c.name)}">×</button></div>`).join("");
  $("#c_clipshint").textContent = list.length ? "Only these clips are used, in this order." : "Leave this empty to use every clip in the project folder above.";
}
$("#c_clips").addEventListener("click", (e) => { const b = e.target.closest("[data-clipdel]"); if (!b) return; S.cut.clips.splice(+b.dataset.clipdel, 1); save(); renderClips(); });
$("#c_addup").onclick = () => { pickTarget = { kind: "clip", i: 0 }; $("#file").accept = "video/*"; $("#file").click(); };
let filmFor = "cut";
$("#c_addfilm").onclick = () => openFilms("cut");
async function openFilms(target) {
  if (!guard()) return;
  filmFor = target;
  $("#picker h2").textContent = "Pick from my films"; $("#picker p.empty").textContent = `Videos already saved on ${PLACE.computer}.`;
  $("#pickList").innerHTML = `<p class="empty">Reading your films…</p>`; picker.showModal();
  try {
    const { projects } = await api("outputs");
    const vids = projects.flatMap((p) => p.files.filter((f) => f.kind === "video").map((f) => ({ path: f.path, name: `${p.name} / ${f.name}` })));
    $("#pickList").innerHTML = vids.map((v) => `<button data-film="${esc(v.path)}" data-name="${esc(v.name)}"><span>${esc(v.name)}</span><em>video</em></button>`).join("") || `<p class="empty">No saved videos yet.</p>`;
  } catch (err) { $("#pickList").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; }
}
$("#pickList").addEventListener("click", (e) => { const b = e.target.closest("button[data-audio]"); if (!b || !pickTarget) return; setSlot(pickTarget.kind, pickTarget.i, { path: b.dataset.audio, name: b.dataset.name }); picker.close(); });
$("#pickList").addEventListener("click", (e) => { const b = e.target.closest("button[data-film]"); if (!b) return; if (filmFor === "captions") { picker.close(); return void setCapVideo({ path: b.dataset.film, name: b.dataset.name }); } (S.cut.clips ??= []).push({ path: b.dataset.film, name: b.dataset.name }); save(); renderClips(); picker.close(); });
$("#c_vol").oninput = (e) => ($("#c_volOut").textContent = e.target.value + "%");
$("#c_clipvol").oninput = (e) => ($("#c_clipVolOut").textContent = e.target.value + "%");
$("#c_hold").onchange = (e) => { S.cut.hold = e.target.checked; save(); };
$("#c_go").onclick = async () => {
  if (!guard()) return;
  const b = $("#c_go"); b.disabled = true; b.textContent = "Cutting…";
  try {
    const out = await api("assemble", { project: $("#c_project").value.trim() || "MyFilm", clips: S.cut.clips?.length ? S.cut.clips.map((c) => c.path) : undefined, music: S.cut.music?.path, voiceover: S.cut.voiceover?.path, music_volume: +$("#c_vol").value / 100, clip_volume: +$("#c_clipvol").value / 100, hold_last_frame: $("#c_hold").checked, output_name: "final" });
    $("#c_out").innerHTML = `<video controls playsinline src="${media(out.output)}&t=${Date.now()}" style="width:100%;border-radius:12px;background:#000"></video>
      <p class="empty" style="margin-top:8px">${out.clips.length} clip(s) · ${out.duration.toFixed(1)}s${out.held_last_frame ? ` · last frame held ${out.held_last_frame}s for the narration` : ""}<br>${esc(out.output)}</p>
      <div class="rowbtns"><button type="button" class="btn small" data-capthis="${esc(out.output)}">Add captions to this film</button></div>`;
    loadGallery();
  } catch (err) { $("#c_out").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; toast(err.message, true); }
  b.disabled = false; b.textContent = "Assemble film";
};

/* ---------- captions ---------- */
const CAP_STYLES = [
  { id: "bold", name: "Bold pop", blurb: "Big capitals; the spoken word lights up", demo: "Like <em>this</em>" },
  { id: "highlight", name: "Highlight", blurb: "The spoken word on a coloured block", demo: "like <em>this</em> one" },
  { id: "reveal", name: "Word by word", blurb: "Words appear as they are said", demo: "word by <i>word</i>" },
  { id: "clean", name: "Clean", blurb: "Classic subtitles; nothing moves", demo: "Easy to read" },
  { id: "boxed", name: "Boxed", blurb: "White words on a dark band", demo: "<span>Readable anywhere</span>" },
];
const CAP_COLORS = {
  bold: ["#FFE135", "#9FE06A", "#FF5A1F", "#38BDF8", "#FF4FA3"],
  highlight: ["#7C3AED", "#16A34A", "#E11D48", "#2563EB", "#F59E0B"],
  reveal: ["#FFFFFF", "#FFE135", "#9FE06A", "#38BDF8", "#FF4FA3"],
};
let capHeard = "", capFor = "", capSetup = null, capTimer, capSeq = 0, capVertical = false;
const capColor = (style) => S.captions.colors?.[style] ?? CAP_COLORS[style]?.[0];
// Bold pop is capitals unless the user picks otherwise; every other style keeps the words as said.
const capLetters = (style) => S.captions.letters?.[style] ?? (style === "bold" ? "capitals" : "as_said");
const CASE_CSS = { as_said: "none", capitals: "uppercase", lowercase: "lowercase" };
// Size is a percentage of the style's normal size; older saved settings said small, medium or large.
const capSize = () => (typeof S.captions.size === "number" ? S.captions.size : { small: 80, medium: 100, large: 120 }[S.captions.size] ?? 100);
// The language spoken in the video. The first time it is the browser's own language when it is one we list, else English.
const capLang = () => S.captions.language ?? "en";
const capLangName = (code) => capSetup?.languages?.find((l) => l.code === code)?.name ?? code;
function capDefaultLang() {
  const mine = (navigator.language || "en").toLowerCase().split("-")[0];
  const code = { nb: "no", nn: "no", fil: "tl", iw: "he" }[mine] ?? mine;
  return capSetup?.languages?.some((l) => l.code === code) ? code : "en";
}
function renderCapLangs() {
  if (!capSetup?.languages) return;
  $("#cap_lang").innerHTML = `<option value="auto">Detect automatically</option>` + capSetup.languages.map((l) => `<option value="${l.code}">${esc(l.name)}</option>`).join("");
  $("#cap_lang").value = capLang();
}
// What has to download before this language can be heard, said in words; "" when nothing does.
function capFetchNote() {
  const m = capSetup?.models, mb = capSetup?.download_mb, l = capLang();
  if (!m) return "";
  if (l === "en") return m.english ? "" : `Getting the speech model for English (${mb.english} MB, one time only), then listening to the video…`;
  if (l === "auto" && !m.detect) return `Getting a small model that recognises the language (${mb.detect} MB, one time only), then listening to the video…`;
  if (l === "auto") return m.english && m.other ? "" : `Listening to the video… The first time a language turns up, its speech model downloads first, one time only (${mb.english} MB for English, ${mb.other} MB for any other language).`;
  return m.other ? "" : `Getting the speech model for ${capLangName(l)} (${mb.other} MB, one time only; a few minutes on a slow connection), then listening to the video…`;
}
function capOpts() {
  const c = S.captions, o = { video: c.video.path, style: c.style, position: c.position, size: capSize(), language: capLang() };
  if (CAP_COLORS[c.style]) o.color = capColor(c.style);
  o.letters = capLetters(c.style);
  const t = $("#cap_text").value;
  if (t.trim() && t.trim() !== capHeard.trim()) o.text = t;
  return o;
}
function renderCaptions() {
  const c = S.captions;
  $("#cap_video").innerHTML = c.video ? `<div class="cliprow"><b>▶</b><span title="${esc(c.video.path)}">${esc(c.video.name)}</span><button type="button" id="cap_clear" aria-label="Remove ${esc(c.video.name)}">×</button></div>` : "";
  $("#cap_styles").innerHTML = CAP_STYLES.map((s) => `<button type="button" class="capstyle${c.style === s.id ? " on" : ""}" data-capstyle="${s.id}"><span class="demo d-${s.id}" style="--hl:${capColor(s.id) ?? "#fff"};text-transform:${CASE_CSS[capLetters(s.id)]}"><span>${s.demo}</span></span><b>${s.name}</b><small>${s.blurb}</small></button>`).join("");
  const cols = CAP_COLORS[c.style];
  $("#cap_colorWrap").hidden = !cols;
  if (cols) $("#cap_colors").innerHTML = cols.map((h) => `<button type="button" data-capcolor="${h}" class="${h === capColor(c.style) ? "on" : ""}" style="background:${h}" aria-label="Colour ${h}"></button>`).join("");
  $("#cap_path").placeholder = `…or paste where a video is saved on ${PLACE.computer}`;
  // Presets show where they put the words on this video's shape; a number is the user's own height.
  const y = typeof c.position === "number" ? c.position : { top: capVertical ? 18 : 12, middle: 50, bottom: capVertical ? 75 : 87 }[c.position];
  $("#cap_y").value = y;
  $("#cap_size").value = capSize();
  $("#cap_sizeOut").textContent = `· ${capSize()}%`;
  $("#cap_yOut").textContent = typeof c.position === "number" ? `· ${y}% down` : `· ${c.position}`;
  $("#cap_go").disabled = !c.video;
}
function showPreview(src, msg, bad) {
  $("#cap_preview").hidden = !src;
  if (src) $("#cap_preview").src = src;
  const e = $("#cap_previewEmpty"); e.hidden = Boolean(src);
  e.textContent = msg ?? "Pick a video to see your captions on it."; e.style.color = bad ? "var(--bad)" : "";
}
// Setup is checked once. whisper.cpp has to be installed by the user; the speech model downloads itself on first use.
async function capReady() {
  if (capSetup?.ready) return true;
  try { capSetup = await api("caption_setup"); } catch (err) { toast(err.message, true); return false; }
  const s = capSetup;
  if (!S.captions.language) { S.captions.language = capDefaultLang(); save(); }
  renderCapLangs();
  $("#cap_setup").innerHTML = s.ready ? "" : `<div class="hint" style="margin:0 0 12px"><b>One-time setup.</b> To hear the words, captions need whisper.cpp, a free program, on ${PLACE.computer}: ${esc(s.whisper_hint)}
    <div class="rowbtns" style="margin-top:10px"><button class="btn small ghost" id="cap_recheck" type="button">I've installed it, check again</button></div></div>`;
  return s.ready;
}
async function setCapVideo(v) {
  S.captions.video = v; S.captions.text = ""; save();
  capHeard = ""; capFor = ""; $("#cap_text").value = ""; $("#cap_out").innerHTML = "";
  renderCaptions(); await capListen();
}
async function capListen() {
  const c = S.captions;
  if (!c.video || !guard() || !(await capReady())) return;
  // The first time in a language, its speech model downloads before anything can be heard.
  showPreview(null, capFetchNote() || "Listening to the video…");
  $("#cap_textNote").textContent = "";
  try {
    const out = await api("transcribe", { video: c.video.path, language: capLang(), words: false });
    api("caption_setup").then((s) => { capSetup = s; }, () => {});
    capHeard = out.text; capFor = c.video.path;
    $("#cap_text").value = c.text || out.text;
    $("#cap_textNote").textContent = `· ${out.word_count} words heard${capLang() === "auto" ? ` in ${capLangName(out.language)}` : ""}`;
    await capPreview();
  } catch (err) { showPreview(null, err.message, true); }
}
async function capPreview() {
  const c = S.captions;
  if (!c.video || capFor !== c.video.path) return;
  const seq = ++capSeq; $("#cap_previewNote").textContent = "· updating…";
  try {
    const out = await api("caption_preview", capOpts());
    if (seq !== capSeq) return;
    showPreview(`${media(out.image)}&t=${Date.now()}`);
    $("#cap_previewNote").textContent = `· a frame at ${out.at.toFixed(1)}s`;
  } catch (err) { if (seq === capSeq) { showPreview(null, err.message, true); $("#cap_previewNote").textContent = ""; } }
}
function capPreviewSoon(ms = 350) { clearTimeout(capTimer); capTimer = setTimeout(capPreview, ms); }
$("#cap_styles").addEventListener("click", (e) => { const b = e.target.closest("[data-capstyle]"); if (!b) return; S.captions.style = b.dataset.capstyle; save(); renderCaptions(); capPreviewSoon(); });
$("#cap_colors").addEventListener("click", (e) => { const b = e.target.closest("[data-capcolor]"); if (!b) return; (S.captions.colors ??= {})[S.captions.style] = b.dataset.capcolor; save(); renderCaptions(); capPreviewSoon(); });
$("#cap_video").addEventListener("click", (e) => { if (!e.target.closest("#cap_clear")) return; S.captions.video = null; S.captions.text = ""; save(); capHeard = ""; capFor = ""; $("#cap_text").value = ""; $("#cap_textNote").textContent = ""; showPreview(null); renderCaptions(); });
$("#cap_lang").addEventListener("change", (e) => {
  // Corrections were made against the words heard in the old language, so they go too.
  S.captions.language = e.target.value; S.captions.text = ""; save();
  capHeard = ""; capFor = ""; $("#cap_text").value = ""; $("#cap_out").innerHTML = "";
  capListen();
});
$("#cap_up").onclick = () => { pickTarget = { kind: "capvideo", i: 0 }; $("#file").accept = "video/*"; $("#file").click(); };
$("#cap_film").onclick = () => openFilms("captions");
$("#cap_pathgo").onclick = () => { const p = $("#cap_path").value.trim().replace(/^["']|["']$/g, ""); if (!p) return; $("#cap_path").value = ""; setCapVideo({ path: p, name: p.split(/[\\/]/).pop() }); };
const capPlace = (y) => { S.captions.position = Math.round(Math.min(95, Math.max(5, y))); save(); renderSegs(); renderCaptions(); capPreviewSoon(); };
$("#cap_y").addEventListener("input", (e) => capPlace(+e.target.value));
$("#cap_size").addEventListener("input", (e) => { S.captions.size = +e.target.value; save(); $("#cap_sizeOut").textContent = `· ${S.captions.size}%`; capPreviewSoon(); });
$("#cap_preview").addEventListener("click", (e) => { const r = e.target.getBoundingClientRect(); capPlace(((e.clientY - r.top) / r.height) * 100); });
$("#cap_preview").addEventListener("load", (e) => { const v = e.target.naturalHeight > e.target.naturalWidth; if (v !== capVertical) { capVertical = v; renderCaptions(); } });
$("#cap_path").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#cap_pathgo").click(); });
$("#cap_text").addEventListener("input", () => { S.captions.text = $("#cap_text").value.trim() === capHeard.trim() ? "" : $("#cap_text").value; save(); capPreviewSoon(1200); });
document.addEventListener("click", async (e) => {
  const take = e.target.closest("[data-capthis]");
  if (take) { const p = take.dataset.capthis; showTab("captions"); return void setCapVideo({ path: p, name: p.split(/[\\/]/).pop() }); }
  if (e.target.closest("#cap_recheck")) { capSetup = null; if (await capReady()) capListen(); }
});
$("#cap_go").onclick = async () => {
  const c = S.captions;
  if (!c.video || !guard()) return;
  const b = $("#cap_go"); b.disabled = true; b.textContent = "Adding captions…";
  $("#cap_out").innerHTML = `<p class="empty">Drawing the captions and laying them over your video. A one-minute video takes about half a minute.</p>`;
  try {
    const out = await api("captions", capOpts());
    $("#cap_out").innerHTML = `<video controls playsinline src="${media(out.output)}&t=${Date.now()}" style="width:100%;max-height:72vh;border-radius:12px;background:#000"></video>
      <p class="empty" style="margin-top:8px">${out.captions} captions · ${out.words} words · ${out.duration.toFixed(1)}s<br>${esc(out.output)}<br>Subtitle file (for YouTube): ${esc(out.srt)}</p>`;
    loadGallery();
  } catch (err) { $("#cap_out").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; toast(err.message, true); }
  b.disabled = false; b.textContent = "Add captions";
};

/* ---------- library ---------- */
const chosen = new Set();
$("#l_load").onclick = async () => {
  if (!guard()) return;
  const b = $("#l_load"); b.disabled = true; b.textContent = "Reading Flow…";
  $("#l_list").innerHTML = `<p class="empty">Scrolling the project…</p>`;
  try { LIB = await api("assets"); chosen.clear(); renderLib(); if (!LIB.length) $("#l_list").innerHTML = `<p class="empty">Nothing in the project yet.</p>`; }
  catch (err) { $("#l_list").innerHTML = `<p class="empty" style="color:var(--bad)">${esc(err.message)}</p>`; }
  b.disabled = false; b.textContent = "Reload library";
};
function renderLib() {
  $("#l_list").innerHTML = LIB.map((a, n) => `<button data-n="${n}" class="${chosen.has(n) ? "on" : ""}"><span>${chosen.has(n) ? "✓ " : ""}${esc(a.name)}</span><em>${a.kind}</em></button>`).join("");
  $("#l_dl").disabled = $("#l_dlhd").disabled = $("#l_trash").disabled = !chosen.size;
}
$("#l_list").addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (!b) return; const n = +b.dataset.n; chosen.has(n) ? chosen.delete(n) : chosen.add(n); renderLib(); });
const dl = (quality) => async () => { if (!guard()) return; toast("Downloading…"); try { const out = await api("download", { project: $("#l_project").value.trim() || "MyFilm", assets: [...chosen].map((n) => LIB[n].name), quality }); toast(`Saved ${out.files.length} file(s)`); loadGallery(); } catch (err) { toast(err.message, true); } };
$("#l_dl").onclick = dl("original"); $("#l_dlhd").onclick = dl("upscaled");
$("#l_trash").onclick = async () => {
  if (!guard()) return;
  const names = [...chosen].map((n) => LIB[n].name);
  // Flow trashes instantly with no question of its own, so the panel asks.
  if (!confirm(`Move ${names.length === 1 ? "this" : `these ${names.length}`} to Flow's Trash?\n\n${names.join("\n")}\n\nYou can restore ${names.length === 1 ? "it" : "them"} from Trash in Flow.`)) return;
  const b = $("#l_trash"); b.disabled = true; b.textContent = "Moving…";
  const failed = [];
  for (const name of names) { try { await api("trash", { name }); } catch (err) { failed.push(`${name}: ${err.message}`); } }
  b.textContent = "Move to Flow's Trash";
  toast(failed.length ? `${names.length - failed.length} moved to Trash. Not moved: ${failed.join("; ")}` : `${names.length} moved to Flow's Trash`, Boolean(failed.length));
  LIB = []; chosen.clear(); $("#l_load").click();
};

/* ---------- roll ---------- */
const sceneCost = (sc) => {
  const m = VIDEO_COST[S.shots.model];
  const per = typeof m === "number" ? m : m(S.shots.resolution, S.shots.duration);
  return per * S.shots.variants;
};
function estimate() {
  const tab = S.tab;
  const btn = $("#roll");
  btn.textContent = tab === "shots" ? "Roll" : tab === "frames" ? "Render" : "Roll";
  if (tab === "frames") {
    const ready = S.frames.scenes.filter((s) => s.prompt.trim()).length;
    $("#estNum").textContent = "0 credits";
    $("#estSub").textContent = `${ready} frame(s) ready · images are free`;
    btn.disabled = busy || !ready;
  } else if (tab === "shots") {
    const ready = S.shots.scenes.filter((s) => s.prompt.trim());
    const total = ready.reduce((n, s) => n + sceneCost(s), 0);
    $("#estNum").textContent = `≈ ${total} credits`;
    $("#estSub").textContent = `${ready.length} shot(s) ready`;
    btn.disabled = busy || !ready.length;
  } else {
    const narrateCost = "Free";
    $("#estNum").textContent = { cast: "Free", narrate: narrateCost, restyle: "≈ 20 credits", cut: "Free", library: "Free" }[tab] ?? "";
    $("#estSub").textContent = { cast: "characters cost nothing", narrate: S.narrate.engine === "gemini" ? "Google AI Studio, free" : `Kokoro, on ${PLACE.computer}`, restyle: "use Restyle clip", cut: "use Assemble film", library: "downloads cost nothing" }[tab] ?? "";
    btn.disabled = true;
  }
}
$("#roll").onclick = async () => {
  if (!guard()) return;
  const group = S.tab === "shots" ? "shots" : "frames";
  const cfg = S[group], video = group === "shots";
  const list = cfg.scenes.filter((x) => x.prompt.trim());
  if (!list.length) return;
  const ref = (v) => (v ? (v.asset ? `asset:${v.asset}` : v.path) : undefined);
  if (!video && cfg.engine === "agent") {
    try { await api("agent", { project: cfg.project, scenes: list.map((s) => s.prompt.trim()), aspect_ratio: cfg.aspect }); toast("Handed to Flow's agent."); poll(); } catch (err) { toast(err.message, true); }
    return;
  }
  const scenes = list.map((sc, i) => ({
    prompt: sc.prompt.trim(),
    type: video ? "video" : "image",
    aspect_ratio: cfg.aspect,
    variants: cfg.variants,
    technique: sc.technique || undefined,
    reference_images: sc.refs.length ? sc.refs.map(ref) : undefined,
    ...(video
      ? { model: cfg.model, max_credits: cfg.max, download_quality: cfg.quality, ...(cfg.model.startsWith("Omni") ? { duration: cfg.duration, resolution: cfg.resolution } : {}), chain_previous: (i > 0 && sc.chain) || undefined, first_frame: sc.chain ? undefined : ref(sc.first), last_frame: ref(sc.last) }
      : { max_credits: 0, reference_previous: (i > 0 && sc.match) || undefined }),
  }));
  const cost = video ? list.reduce((n, s) => n + sceneCost(s), 0) : 0;
  if (cost > 0 && !confirm(`Queue ${scenes.length} shot(s) for about ${cost} credits?`)) return;
  try { await api("generate", { project: cfg.project, scenes }); toast(video ? "Rolling." : "Rendering frames."); poll(); } catch (err) { toast(err.message, true); }
};

/* ---------- monitor + gallery ---------- */
const slateFolder = () => (S[S.tab]?.project ?? S.frames.project).trim().replace(/[^\w.-]+/g, "_");
async function loadGallery(prefer) {
  try { GAL = (await api("outputs")).projects; } catch { return; }
  const sel = $("#galProject"), want = prefer || sel.value || slateFolder();
  sel.innerHTML = GAL.map((p) => `<option value="${esc(p.name)}">${esc(p.name)} · ${p.files.length}</option>`).join("") || `<option value="">Nothing saved yet</option>`;
  if (GAL.some((p) => p.name === want)) sel.value = want;
  renderGallery(); renderTakes();
}
// Which saved files each tab's gallery shows. Shots uses stills as first and last frames as well as clips.
const GALLERY_KINDS = { cast: ["image"], frames: ["image"], shots: ["video", "image"], restyle: ["video"], cut: ["video"], captions: ["video"] };
// How to name this computer and its bin. Starts with the Mac wording and is replaced by what the server reports, so a
// PC says "this PC" and "the Recycle Bin".
let PLACE = { computer: "this Mac", bin: "the Mac's Trash", binShort: "Mac Trash", platform: "darwin" };
function applyPlace(p) {
  if (!p) return;
  PLACE = { ...PLACE, ...p, binShort: p.platform === "win32" ? "Recycle Bin" : p.platform === "darwin" ? "Mac Trash" : "Trash" };
  $$("[data-place]").forEach((el) => { const v = PLACE[el.dataset.place]; if (v) el.textContent = v; });
}
function renderTakes() {
  const takes = GAL.flatMap((p) => p.files.filter((f) => f.kind === "audio").map((f) => ({ ...f, project: p.name }))).sort((a, b) => b.mtime - a.mtime);
  $("#n_takes").innerHTML = takes.length
    ? takes.map((t) => `<div class="take"><div style="min-width:0"><b>${esc(t.name)}</b><small>${esc(t.project)}</small></div><button type="button" class="btn small ghost" data-taketrash="${esc(t.path)}" style="border-color:var(--bad);color:var(--bad)">Move to ${PLACE.binShort}</button><audio controls preload="none" src="${media(t.path)}"></audio></div>`).join("")
    : `<p class="empty">No narrations saved yet.</p>`;
}
$("#n_takes").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-taketrash]"); if (!b) return;
  if (await discardLocal(b.dataset.taketrash, `"${b.dataset.taketrash.split(/[\\/]/).pop()}"`)) loadGallery();
});
function renderGallery() {
  const p = GAL.find((x) => x.name === $("#galProject").value);
  $("#galInfo").textContent = p ? p.dir : `Finished work is saved on ${PLACE.computer} and listed here.`;
  const want = GALLERY_KINDS[S.tab] ?? ["image", "video"];
  $("#gal").innerHTML = (p?.files ?? []).map((f, n) => !want.includes(f.kind) ? "" : `<figure data-n="${n}">${f.kind === "video" ? `<video muted playsinline preload="metadata" src="${media(f.path)}#t=0.1"></video>` : `<img loading="lazy" src="${media(f.path)}">`}<figcaption>${esc(f.name)}</figcaption></figure>`).join("");
}
$("#galProject").onchange = renderGallery;
$("#gal").addEventListener("click", (e) => {
  const fig = e.target.closest("figure"); if (!fig) return;
  const f = GAL.find((x) => x.name === $("#galProject").value).files[+fig.dataset.n];
  $("#viewerBody").innerHTML = f.kind === "video" ? `<video controls autoplay playsinline src="${media(f.path)}"></video>` : `<img src="${media(f.path)}">`;
  $("#viewerPath").textContent = f.path; $("#viewerPath").title = f.path; viewer.showModal();
});
$("#viewer").addEventListener("close", () => ($("#viewerBody").innerHTML = ""));
// Files on this computer: moved to its own bin (Mac Trash, Windows Recycle Bin), so anything removed by mistake can be put back.
async function discardLocal(path, label) {
  if (!confirm(`Move ${label} to ${PLACE.bin}?\n\n${path}\n\nYou can put it back from there.`)) return false;
  try { await api("discard", { path }); toast(`${label} moved to ${PLACE.bin}`); return true; }
  catch (err) { toast(err.message, true); return false; }
}
$("#viewerTrash").onclick = async () => {
  const path = $("#viewerPath").textContent; if (!path) return;
  if (await discardLocal(path, `"${path.split(/[\\/]/).pop()}"`)) { viewer.close(); loadGallery(); }
};
$("#galTrashDir").onclick = async () => {
  const p = GAL.find((x) => x.name === $("#galProject").value); if (!p) return;
  if (await discardLocal(p.dir, `the "${p.name}" folder and its ${p.files.length} file(s)`)) loadGallery();
};
$("#jobs").addEventListener("click", async (e) => {
  const r = e.target.closest("[data-retry]"), c = e.target.closest("[data-cancel]");
  try { if (r) await api("retry", { job_ids: [r.dataset.retry] }); if (c) await api("cancel", { job_id: c.dataset.cancel }); if (r || c) poll(); }
  catch (err) { toast(err.message, true); }
});
function renderStatus(st) {
  const f = st.flow, active = st.jobs.some((j) => j.status === "running" || j.status === "queued");
  busy = false;
  const cls = !f.signedIn || !f.inProject ? "down" : active ? "rolling" : "ready";
  const text = !f.signedIn ? "Not signed in" : !f.inProject ? "No project open" : active ? "Working" : "Ready";
  if (f.credits_remaining !== undefined) renderStatus.credits = f.credits_remaining;
  if (f.plan) renderStatus.plan = f.plan;
  $("#status").innerHTML = `<span class="pill"><i class="tally ${cls}"></i>${text}</span>${renderStatus.plan ? `<span class="pill">${esc(renderStatus.plan)}</span>` : ""}${renderStatus.credits !== undefined ? `<span class="pill">${renderStatus.credits.toLocaleString()} credits</span>` : ""}`;
  $("#hint").innerHTML = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : "";
  $("#pacing").innerHTML = st.pacing ? `<div class="pacing">⏱ ${esc(st.pacing)}</div>` : "";
  const jobs = [...st.jobs].reverse();
  const sig = JSON.stringify(jobs.map((j) => [j.id, j.status, j.progress, j.files.length, j.credits, j.attempts, j.failed_scenes?.length ?? 0]));
  if (sig !== renderStatus.sig) {
    if (renderStatus.sig && LIVE) loadGallery(slateFolder());
    renderStatus.sig = sig;
    $("#jobs").innerHTML = jobs.map((j) => `<div class="job"><div class="top"><span class="name">${esc((j.project || "").split(/[\\/]/).pop())} · ${esc(j.scene)}</span>
      <span class="badge ${j.status}">${j.status}${j.progress ? " " + esc(j.progress) : ""}</span>${j.credits !== undefined ? `<span class="badge">${j.credits} cr</span>` : ""}${j.attempts > 1 ? `<span class="badge">try ${j.attempts}</span>` : ""}
      ${j.status === "queued" ? `<button class="btn small ghost" data-cancel="${j.id}">Cancel</button>` : ""}${/failed|cancelled/.test(j.status) ? `<button class="btn small" data-retry="${j.id}">Retry</button>` : ""}${j.status === "done" && j.failed_scenes?.length ? `<button class="btn small" data-retry="${j.id}">Retry ${j.failed_scenes.length} failed image${j.failed_scenes.length > 1 ? "s" : ""}</button>` : ""}</div>
      ${j.status === "running" ? `<div class="meter"><i style="width:${parseInt(j.progress) || 4}%"></i></div>` : ""}
      <p>${esc(j.prompt)}</p>${j.note ? `<p style="color:var(--warn)">${esc(j.note)}</p>` : ""}${j.error ? `<p class="err">${esc(j.error)}</p>` : ""}
      ${j.files.map((p) => (/\.(mp4|webm|mov)$/i.test(p) ? `<video controls playsinline preload="metadata" src="${media(p)}"></video>` : /\.(m4a|mp3|wav)$/i.test(p) ? `<audio controls src="${media(p)}"></audio>` : `<img class="out" src="${media(p)}">`)).join("")}</div>`).join("") || `<p class="empty">Nothing queued yet.</p>`;
  }
  estimate();
  return active;
}
let timer, wasActive = false;
async function poll(detailed = false) {
  clearTimeout(timer);
  try {
    const active = renderStatus(await api("status", { detailed }));
    if (wasActive && !active) { wasActive = false; loadGallery(slateFolder()); return poll(true); }
    wasActive = active; timer = setTimeout(poll, active ? 3000 : 20000);
  } catch { $("#status").innerHTML = `<span class="pill"><i class="tally down"></i>Server offline</span>`; timer = setTimeout(poll, 5000); }
}

/* ---------- boot ---------- */
function renderAll() {
  for (const [id, val] of [["f_project", S.frames.project], ["s_project", S.shots.project], ["n_project", S.narrate.project], ["c_project", S.cut.project], ["e_project", S.cut.project], ["l_project", S.cut.project]]) if ($("#" + id) && !$("#" + id).value) $("#" + id).value = val;
  $("#s_model").innerHTML = Object.keys(VIDEO_COST).map((m) => `<option ${m === S.shots.model ? "selected" : ""}>${m}</option>`).join("");
  $("#f_aspect").innerHTML = FRAME_SHAPES.map(([r, name]) => `<option value="${r}" ${r === S.frames.aspect ? "selected" : ""}>${r} ${name}</option>`).join("");
  renderSegs(); renderScenes(); renderCast(); renderNarrate();
  const mus = $('[data-slot="music"]'), vo = $('[data-slot="voiceover"]');
  if (mus) mus.outerHTML = slotHtml("music", 0, S.cut.music, "Music track");
  if (vo) vo.outerHTML = slotHtml("voiceover", 0, S.cut.voiceover, "Narration");
  $("#c_hold").checked = S.cut.hold;
  renderClips(); renderCaptions();
  if ($("#n_style")) $("#n_style").value = S.narrate.style ?? "";
  estimate(); save();
}
$("#s_model").addEventListener("change", (e) => { S.shots.model = e.target.value; save(); renderAll(); });
$("#f_aspect").addEventListener("change", (e) => { S.frames.aspect = e.target.value; save(); renderAll(); });
for (const [id, path] of [["f_project", "frames"], ["s_project", "shots"], ["n_project", "narrate"], ["c_project", "cut"]])
  $("#" + id).addEventListener("input", (e) => { S[path].project = e.target.value; save(); });
(async () => {
  if (!LIVE) {
    $("#offline").innerHTML = `<div class="hint" style="border-color:var(--bad)"><b>This is a static preview — nothing here is connected.</b><br>Start the real panel: double-click <b>Flow Studio.command</b> in the flow-mcp folder, then use <b>http://127.0.0.1:8787</b>.</div>`;
    $("#status").innerHTML = `<span class="pill"><i class="tally down"></i>Not connected</span>`;
    renderAll(); showTab(S.tab); return;
  }
  try { [TECH, VOICES] = await Promise.all([api("techniques"), api("voices")]); } catch { VOICES = { kokoro: [], gemini: [] }; }
  applyPlace(VOICES.place);
  loadCast().then((c) => { CAST = c; renderCast(); }).catch(() => {});
  renderAll(); showTab(hashTab() ?? S.tab); poll(true); loadGallery();
})();
