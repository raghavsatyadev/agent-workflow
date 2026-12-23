// Captions layout, headless Chrome rendering, preview, and burning onto video.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

import {
  BIG,
  CACHE_DIR,
  CAPTION_LANGUAGES,
  CAPTION_STYLES,
  CLAUSE_END,
  FFMPEG,
  FULL_WIDTH,
  RTL,
  SENTENCE_END,
  UNSPACED,
  joiner,
  lettersOf,
  norm,
  probe,
  run,
  segmentWords,
  type CaptionLetters,
  type CaptionOptions,
  type CaptionPosition,
  type CaptionResult,
  type CaptionSize,
  type CaptionStyle,
  type RunError,
  type Transcript,
  type Word,
} from "./captions-types.js";
import { captionSetup, transcribe } from "./captions-whisper.js";
import { chromeExecutable } from "./chrome.js";

export {
  CACHE_DIR,
  CAPTION_LANGUAGES,
  CAPTION_STYLES,
  captionSetup,
  transcribe,
  type CaptionLetters,
  type CaptionOptions,
  type CaptionPosition,
  type CaptionResult,
  type CaptionSize,
  type CaptionStyle,
  type Transcript,
  type Word,
};

const FONT = { bold: 7.2, highlight: 6.2, reveal: 6.4, clean: 4.6, boxed: 4.6 };
const CHAR_EM = { bold: 0.74, highlight: 0.56, reveal: 0.56, clean: 0.52, boxed: 0.52 };
const SIZE = { small: 0.82, medium: 1, large: 1.2 };
const scaleOf = (size: CaptionSize) => (typeof size === "number" ? Math.min(2.5, Math.max(0.4, size / 100)) : SIZE[size]);
const LEAD = 0.12;

/* ---------- fixing the words ---------- */

export function alignText(timed: Word[], text: string, lang = "en"): Word[] {
  const toks: { text: string; br: boolean }[] = [];
  text.split("\n").forEach((line, li) =>
    (UNSPACED.has(lang) ? segmentWords(line, lang).map((w) => w.text) : line.split(/\s+/).filter(Boolean)).forEach((t, i) => toks.push({ text: t, br: li > 0 && i === 0 })),
  );
  if (!toks.length) return [];
  const a = timed.map((w) => norm(w.text));
  const b = toks.map((t) => norm(t.text));
  const n = a.length;
  const m = b.length;
  const match = new Array<number>(m).fill(-1);
  if (n * m <= 25_000_000) {
    const W = m + 1;
    const L = new Uint16Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) L[i * W + j] = a[i] && a[i] === b[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    for (let i = 0, j = 0; i < n && j < m; ) {
      if (a[i] && a[i] === b[j]) match[j++] = i++;
      else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++;
      else j++;
    }
  } else {
    for (let i = 0, j = 0; j < m; j++) {
      const k = a.slice(i, i + 40).indexOf(b[j]);
      if (b[j] && k >= 0) {
        match[j] = i + k;
        i += k + 1;
      }
    }
  }
  const out: Word[] = toks.map((t, k) => (match[k] >= 0 ? { ...t, start: timed[match[k]].start, end: timed[match[k]].end } : { ...t, start: NaN, end: NaN }));
  for (let k = 0; k < m; ) {
    if (!Number.isNaN(out[k].start)) {
      k++;
      continue;
    }
    let e = k;
    while (e < m && Number.isNaN(out[e].start)) e++;
    const heard: number[] = [];
    for (let i = k > 0 ? match[k - 1] + 1 : 0; i < (e < m ? match[e] : n); i++) if (a[i]) heard.push(i);
    if (heard.length === e - k) {
      for (let q = k; q < e; q++) {
        out[q].start = timed[heard[q - k]].start;
        out[q].end = timed[heard[q - k]].end;
      }
      k = e;
      continue;
    }
    let from = heard.length ? timed[heard[0]].start : k > 0 ? out[k - 1].end : (timed[0]?.start ?? 0);
    const to = heard.length ? timed[heard[heard.length - 1]].end : e < m ? out[e].start : Math.max(from + 0.35 * (e - k), timed.at(-1)?.end ?? 0);
    if (!heard.length && e < m) from = Math.max(from, to - 0.3 * (e - k));
    const step = Math.max(0.05, (to - from) / (e - k));
    for (let q = k; q < e; q++) {
      out[q].start = from + step * (q - k);
      out[q].end = from + step * (q - k + 1);
    }
    k = e;
  }
  return out;
}

/* ---------- laying out captions ---------- */

interface State {
  words: string[];
  active: number;
  scale: number;
  from: number;
  to: number;
}

function paginate(words: Word[], maxWords: number, maxChars: number, sep: string): Word[][] {
  const pages: Word[][] = [];
  let cur: Word[] = [];
  let chars = 0;
  for (const w of words) {
    const prev = cur.at(-1);
    const brk =
      prev !== undefined &&
      (w.br ||
        cur.length >= maxWords ||
        chars + w.text.length > maxChars ||
        SENTENCE_END.test(prev.text) ||
        CLAUSE_END.test(prev.text) ||
        w.start - prev.end > 0.6);
    if (brk) {
      pages.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.text.length + sep.length;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

function layout(heard: Word[], style: CaptionStyle, width: number, height: number, size: CaptionSize, letters: CaptionLetters, lead: number, lang: string): { pages: Word[][]; states: State[] } {
  const longest = (t: string) => Math.min(1.4, 0.35 + 0.075 * t.replace(/[^\p{L}\p{N}]/gu, "").length);
  const words = heard.map((w) => {
    const start = Math.max(0, w.start - lead);
    return { ...w, start, end: Math.max(start, Math.min(w.end - lead, start + longest(w.text))) };
  });
  const s = CAPTION_STYLES[style];
  const u = (Math.min(width, height) / 100) * scaleOf(size);
  const wide = FULL_WIDTH.has(lang) ? 1 : CHAR_EM[style] * (letters === "capitals" && style !== "bold" ? 1.2 : letters !== "capitals" && style === "bold" ? 0.85 : 1);
  const perLine = Math.max(8, Math.floor(boxWidth(style, width, height) / (FONT[style] * u * wide)));
  const pages = paginate(words, s.maxWords * (UNSPACED.has(lang) ? 3 : 1), perLine * 2, joiner(lang));
  const shown = (t: string) => (letters === "as_said" ? t : t.replace(/[.,;:。、，；：،؛]+$/, ""));
  const states: State[] = [];
  let clock = 0;
  const push = (st: State) => {
    st.from = Math.max(st.from, clock);
    if (st.to - st.from < 0.02) return;
    states.push(st);
    clock = st.to;
  };
  pages.forEach((p, pi) => {
    const start = p[0].start;
    const next = pages[pi + 1]?.[0].start;
    let end = p[p.length - 1].end + 0.25;
    if (next !== undefined) end = next - end < 0.5 ? next : Math.min(end, next);
    const texts = p.map((w) => shown(w.text));
    const first = states.length;
    if (!s.highlight) push({ words: texts, active: -1, scale: 1, from: start, to: end });
    else p.forEach((w, i) => push({ words: texts, active: i, scale: 1, from: i === 0 ? start : w.start, to: i < p.length - 1 ? p[i + 1].start : end }));
    const leadState = states[first];
    if (s.pop && leadState && leadState.to - leadState.from > 0.2) {
      const t = leadState.from;
      states.splice(
        first,
        1,
        { ...leadState, scale: 0.78, from: t, to: t + 0.05 },
        { ...leadState, scale: 0.94, from: t + 0.05, to: t + 0.1 },
        { ...leadState, scale: 1.05, from: t + 0.1, to: t + 0.15 },
        { ...leadState, from: t + 0.15 },
      );
    }
  });
  return { pages, states };
}

const boxWidth = (style: CaptionStyle, width: number, height: number) =>
  width * (height > width ? 0.86 : style === "clean" || style === "boxed" ? 0.8 : 0.72);

function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? "#111111" : "#FFFFFF";
}

function namesIn(words: Word[], extra: string[] = []): string[] {
  const names = new Set(extra.map(norm).filter(Boolean));
  words.forEach((w, i) => {
    const bare = w.text.replace(/^[^\p{L}\p{N}]+/u, "");
    const startsSentence = i === 0 || w.br || SENTENCE_END.test(words[i - 1].text);
    if (!startsSentence && /^\p{Lu}/u.test(bare) && !/^I(['’]|$)/u.test(bare)) names.add(norm(w.text));
  });
  return [...names];
}

function pageHtml(style: CaptionStyle, o: { width: number; height: number; position: CaptionPosition; size: CaptionSize; color: string; letters: CaptionLetters; lang: string; names?: string[]; background?: string }): string {
  const { width: W, height: H } = o;
  const vertical = H > W;
  const font = FONT[style] * (Math.min(W, H) / 100) * scaleOf(o.size);
  const place =
    typeof o.position === "number"
      ? `top:${Math.min(96, Math.max(4, o.position))}%;transform:translate(-50%,-50%)`
      : o.position === "middle"
        ? "top:50%;transform:translate(-50%,-50%)"
        : o.position === "top"
          ? `top:${vertical ? 13 : 7}%;transform:translateX(-50%)`
          : `bottom:${vertical ? 21 : 8}%;transform:translateX(-50%)`;
  const sans = `system-ui,-apple-system,"Segoe UI","Helvetica Neue",Arial,sans-serif`;
  const outline = (w: string) => `.w{position:relative;display:inline-block}.w::before{content:attr(data-t);position:absolute;left:0;top:0;z-index:-1;-webkit-text-stroke:${w} #000;color:#000}`;
  const css = {
    bold: `.cap{font:900 ${font}px/1.12 "Arial Black","Arial Bold",Impact,${sans};text-transform:uppercase;letter-spacing:.01em;color:#fff}
      ${outline(".17em")}.w::before{text-shadow:0 .07em 0 rgba(0,0,0,.55)}.w{margin:0 .07em}.w.on{color:var(--hl);transform:scale(1.06)}`,
    highlight: `.cap{font:800 ${font}px/1.32 ${sans};color:#fff}
      .w{display:inline-block;padding:.02em .13em .07em;margin:0 -.04em;border-radius:.2em;text-shadow:0 .05em .2em rgba(0,0,0,.75)}.w.on{background:var(--hl);color:var(--on);text-shadow:none}`,
    reveal: `.cap{font:800 ${font}px/1.2 ${sans};color:#fff}${outline(".13em")}.later{visibility:hidden}.w.on{color:var(--hl)}`,
    clean: `.cap{font:700 ${font}px/1.25 ${sans};color:#fff;text-shadow:0 .04em .12em rgba(0,0,0,.9),0 0 .35em rgba(0,0,0,.55)}`,
    boxed: `.cap{font:700 ${font}px/1.55 ${sans};color:#fff}.inner{display:inline;background:rgba(0,0,0,.74);padding:.12em .45em;border-radius:.28em;-webkit-box-decoration-break:clone;box-decoration-break:clone}`,
  }[style];
  const lang = /^[a-z]{2,3}$/.test(o.lang) ? o.lang : "en";
  return `<!doctype html><html lang="${lang}"${RTL.has(lang) ? ' dir="rtl"' : ""}><head><meta charset="utf-8"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${o.background ? `#000 url(${o.background}) center/100% 100% no-repeat` : "transparent"}}
.cap{position:absolute;left:50%;width:${boxWidth(style, W, H)}px;text-align:center;text-wrap:balance;--hl:${o.color};--on:${textOn(o.color)};${place};-webkit-font-smoothing:antialiased}
.inner{display:block;transform-origin:50% 60%}
${css}
.cap{text-transform:${{ as_said: "none", capitals: "uppercase", lowercase: "lowercase" }[o.letters]}}
.w.name{text-transform:none}
${UNSPACED.has(lang) ? ".w{margin-left:.03em;margin-right:.03em}" + (style === "highlight" ? ".w{margin-left:-.07em;margin-right:-.07em}" : "") : ""}
</style></head><body><div class="cap"><div class="inner" id="inner"></div></div><script>
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NAMES = new Set(${JSON.stringify(o.letters === "lowercase" ? (o.names ?? []) : [])});
const isName = (w) => NAMES.has(w.toLowerCase().replace(/[^\\p{L}\\p{N}']+/gu, ""));
window.paint = (s) => {
  const el = document.getElementById("inner");
  el.style.transform = s.scale === 1 ? "" : "scale(" + s.scale + ")";
  el.innerHTML = s.words.map((w, i) => '<span class="w' + (i === s.active ? " on" : "") + (isName(w) ? " name" : "") + (${style === "reveal"} && i > s.active ? " later" : "") + '" data-t="' + esc(w) + '">' + esc(w) + "</span>").join(${JSON.stringify(joiner(lang))});
};
</script></body></html>`;
}

/* ---------- drawing ---------- */

let browser: Promise<Browser> | null = null;
let idle: NodeJS.Timeout | undefined;

async function drawingBrowser(): Promise<Browser> {
  clearTimeout(idle);
  browser ??= chromium.launch({ executablePath: chromeExecutable(), headless: true, args: ["--hide-scrollbars", "--force-color-profile=srgb"] }).catch((err) => {
    browser = null;
    throw err;
  });
  return browser;
}
function releaseBrowser(): void {
  clearTimeout(idle);
  idle = setTimeout(async () => {
    const b = await browser?.catch(() => null);
    browser = null;
    await b?.close().catch(() => {});
  }, 90_000);
  idle.unref?.();
}

async function withPage<T>(width: number, height: number, html: string, use: (page: Page) => Promise<T>): Promise<T> {
  const b = await drawingBrowser();
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
    const page = await ctx.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    return await use(page);
  } finally {
    await ctx.close().catch(() => {});
    releaseBrowser();
  }
}

/* ---------- putting it together ---------- */

const pickColor = (o: CaptionOptions) => (o.color && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : CAPTION_STYLES[o.style].color);
const withDefaults = (o: CaptionOptions): CaptionOptions => ({ ...o, size: o.size ?? "medium", position: o.position ?? "bottom" });

async function timedWords(video: string, o: CaptionOptions): Promise<{ transcript: Transcript; words: Word[] }> {
  const given = o.words?.filter((w) => w.text.trim() && Number.isFinite(w.start) && Number.isFinite(w.end)).sort((p, q) => p.start - q.start);
  const transcript: Transcript = given?.length
    ? { words: given, text: given.map((w) => w.text).join(" "), language: o.language && o.language !== "auto" ? o.language : "en", model: "given timings" }
    : await transcribe(video, o.language ?? "auto");
  const edited = o.text?.trim();
  const flat = (s: string) =>
    UNSPACED.has(transcript.language) ? norm(s.replace(/\s+/g, "")) : s.split(/\s+/).map(norm).filter(Boolean).join(" ");
  const same = edited !== undefined && flat(edited) === flat(transcript.text) && !edited.includes("\n");
  return { transcript, words: edited && !same ? alignText(transcript.words, edited, transcript.language) : transcript.words };
}

export async function previewCaptions(video: string, opts: CaptionOptions): Promise<{ image: string; at: number }> {
  const o = withDefaults(opts);
  const info = await probe(video);
  const { transcript, words } = await timedWords(video, o);
  const lang = transcript.language;
  const { pages, states } = layout(words, o.style, info.width, info.height, o.size, lettersOf(o), o.lead ?? LEAD, lang);
  const want = (pages[0]?.[0].start ?? 0) + ((pages.at(-1)?.at(-1)?.end ?? 0) - (pages[0]?.[0].start ?? 0)) * 0.33;
  const page = pages.filter((p) => p.length >= Math.min(2, CAPTION_STYLES[o.style].maxWords)).sort((p, q) => Math.abs(p[0].start - want) - Math.abs(q[0].start - want))[0] ?? pages[0];
  const mid = page ? page[Math.floor((page.length - 1) / 2)] : undefined;
  const state = states.find((s) => mid && s.from <= mid.start + 0.01 && s.to > mid.start && s.scale === 1) ?? states.find((s) => s.scale === 1);
  const at = state ? (state.from + state.to) / 2 : Math.min(1, info.duration / 2);

  mkdirSync(CACHE_DIR, { recursive: true });
  const key = createHash("sha1").update(video).digest("hex").slice(0, 12);
  const frame = join(CACHE_DIR, `frame-${key}.jpg`);
  await run(FFMPEG, ["-v", "error", "-y", "-ss", at.toFixed(3), "-i", video, "-frames:v", "1", "-q:v", "3", frame], BIG);
  const background = `data:image/jpeg;base64,${readFileSync(frame).toString("base64")}`;
  const image = join(CACHE_DIR, `preview-${key}.jpg`);
  await withPage(info.width, info.height, pageHtml(o.style, { ...info, position: o.position, size: o.size, color: pickColor(o), letters: lettersOf(o), lang, names: namesIn(words, o.names), background }), async (p) => {
    if (state) await p.evaluate((s) => (window as unknown as { paint: (s: unknown) => void }).paint(s), state);
    await p.screenshot({ path: image, type: "jpeg", quality: 85 });
  });
  rmSync(frame, { force: true });
  return { image, at };
}

const stamp = (t: number) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

export async function burnCaptions(video: string, opts: CaptionOptions, output: string): Promise<CaptionResult> {
  const o = withDefaults(opts);
  const info = await probe(video);
  const { transcript, words } = await timedWords(video, o);
  const lang = transcript.language;
  const sep = joiner(lang);
  const { pages, states } = layout(words, o.style, info.width, info.height, o.size, lettersOf(o), o.lead ?? LEAD, lang);
  if (!states.length) throw new Error("There are no words to put on screen.");

  const work = mkdtempSync(join(tmpdir(), "flow-captions-"));
  try {
    const files = new Map<string, string>();
    await withPage(info.width, info.height, pageHtml(o.style, { ...info, position: o.position, size: o.size, color: pickColor(o), letters: lettersOf(o), lang, names: namesIn(words, o.names) }), async (p) => {
      await p.screenshot({ path: join(work, "blank.png"), omitBackground: true });
      for (const s of states) {
        const id = JSON.stringify([s.words, s.active, s.scale]);
        if (files.has(id)) continue;
        const name = `c${String(files.size + 1).padStart(5, "0")}.png`;
        await p.evaluate((st) => (window as unknown as { paint: (s: unknown) => void }).paint(st), s);
        await p.screenshot({ path: join(work, name), omitBackground: true });
        files.set(id, name);
      }
    });

    const lines = ["ffconcat version 1.0"];
    let t = 0;
    const add = (file: string, dur: number) => lines.push(`file '${file}'`, `duration ${dur.toFixed(3)}`);
    for (const s of states) {
      if (s.from - t > 0.0005) add("blank.png", s.from - t);
      add(files.get(JSON.stringify([s.words, s.active, s.scale]))!, s.to - s.from);
      t = s.to;
    }
    add("blank.png", Math.max(0.05, info.duration - t + 1));
    lines.push("file 'blank.png'");
    writeFileSync(join(work, "captions.ffconcat"), lines.join("\n") + "\n");

    await run(
      FFMPEG,
      [
        "-v", "error", "-y",
        "-i", video,
        "-f", "concat", "-safe", "0", "-i", join(work, "captions.ffconcat"),
        "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto:eof_action=pass[v]",
        "-map", "[v]", "-map", "0:a?",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", info.audio === "aac" ? "copy" : "aac", ...(info.audio === "aac" ? [] : ["-b:a", "192k"]),
        "-movflags", "+faststart",
        output,
      ],
      BIG,
    ).catch((err: RunError) => {
      throw new Error(`ffmpeg could not add the captions: ${String(err.stderr ?? err.message).trim().split("\n").at(-1)}`);
    });

    const srt = output.replace(/\.[^.]+$/, ".srt");
    writeFileSync(
      srt,
      pages
        .map((p, i) => {
          const next = pages[i + 1]?.[0].start;
          const end = next !== undefined ? Math.min(p[p.length - 1].end + 0.25, next) : p[p.length - 1].end + 0.25;
          return `${i + 1}\n${stamp(p[0].start)} --> ${stamp(end)}\n${p.map((w) => w.text).join(sep)}\n`;
        })
        .join("\n"),
    );
    return { output, srt, captions: pages.length, words: words.length, duration: info.duration, transcript: words.map((w) => w.text).join(sep), language: lang, model: transcript.model };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export function captionedName(dir: string, video: string): string {
  const stem = basename(video, extname(video)).replace(/[^\w.-]+/g, "_");
  for (let i = 1; ; i++) {
    const out = join(dir, `${stem}-captions${i > 1 ? `-${i}` : ""}.mp4`);
    if (!existsSync(out)) return out;
  }
}

export async function renderEndCard(text: string, width: number, height: number, background: string | undefined, out: string): Promise<string> {
  const bg = background && existsSync(background) ? `data:image/jpeg;base64,${readFileSync(background).toString("base64")}` : "";
  const size = Math.round(Math.min(width, height) * (text.length > 40 ? 0.085 : 0.12));
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#111}
    .bg{position:absolute;inset:-40px;background:${bg ? `url(${bg}) center/cover` : "#111"};filter:blur(28px) brightness(.42)}
    .t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 8%;
       font:900 ${size}px/1.12 "Arial Black","Helvetica Neue",Arial,sans-serif;color:#fff;text-wrap:balance;
       text-shadow:0 ${Math.round(size / 12)}px ${Math.round(size / 3)}px rgba(0,0,0,.55);white-space:pre-line}
  </style></head><body><div class="bg"></div><div class="t">${esc(text.trim())}</div></body></html>`;
  try {
    await withPage(width, height, html, (page) => page.screenshot({ path: out, type: "png" }));
  } finally {
    releaseBrowser();
  }
  return out;
}
