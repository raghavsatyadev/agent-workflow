// Speech recognition, model downloading, and VAD span detection for captions (whisper.cpp).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";

import {
  BIG,
  CACHE_DIR,
  CAPTION_LANGUAGES,
  CLOSER,
  FFMPEG,
  MODEL_DIR,
  OPENER,
  UNSPACED,
  WHISPER,
  joiner,
  probe,
  run,
  segmentWords,
  type RunError,
  type Transcript,
  type Word,
} from "./captions-types.js";
import { IS_MAC, IS_WIN } from "./platform.js";

const SPEECH_MODELS = {
  english: { file: "ggml-base.en.bin", mb: 148, purpose: "for English" },
  other: { file: "ggml-large-v3-turbo-q5_0.bin", mb: 574, purpose: "for this language" },
  detect: { file: "ggml-base-q5_1.bin", mb: 60, purpose: "that recognises the language" },
  vad: { file: "ggml-silero-v5.1.2.bin", mb: 0.8, purpose: "that finds where the speech is", base: "https://huggingface.co/ggml-org/whisper-vad/resolve/main" },
} as const;
type SpeechModel = keyof typeof SPEECH_MODELS;
const MODEL_BASE = (process.env.FLOW_MCP_MODEL_BASE ?? "https://huggingface.co/ggerganov/whisper.cpp/resolve/main").replace(/\/+$/, "");
const THREADS = String(Math.max(2, Math.min(8, cpus().length - 1)));

const MODEL_DIRS = [MODEL_DIR, join(homedir(), ".cache", "whisper-models"), join(homedir(), ".cache", "whisper.cpp")];
const PREFERENCE: Record<SpeechModel, string[]> = {
  english: ["ggml-small.en.bin", "ggml-base.en.bin", "ggml-medium.en.bin"],
  other: ["ggml-large-v3-turbo.bin", "ggml-large-v3-turbo-q5_0.bin", "ggml-large-v3.bin", "ggml-medium.bin", "ggml-small.bin"],
  detect: ["ggml-base-q5_1.bin", "ggml-base.bin", "ggml-small-q5_1.bin", "ggml-small.bin", "ggml-large-v3-turbo-q5_0.bin", "ggml-large-v3-turbo.bin", "ggml-medium.bin", "ggml-large-v3.bin"],
  vad: ["ggml-silero-v5.1.2.bin"],
};
const installed = (kind: SpeechModel): string | undefined => PREFERENCE[kind].flatMap((name) => MODEL_DIRS.map((d) => join(d, name))).find((p) => existsSync(p));

async function modelFor(lang: string): Promise<string> {
  if (process.env.FLOW_MCP_WHISPER_MODEL) return process.env.FLOW_MCP_WHISPER_MODEL;
  if (lang !== "en") return installed("other") ?? fetchModel("other");
  const english = installed("english");
  if (english) return english;
  const other = installed("other");
  return fetchModel("english").catch((err: Error) => {
    if (other) return other;
    throw err;
  });
}

const WHISPER_HINT = IS_MAC
  ? "brew install whisper-cpp"
  : IS_WIN
    ? "download whisper-cli from github.com/ggml-org/whisper.cpp/releases and put it on your PATH (or set FLOW_MCP_WHISPER)"
    : "install whisper.cpp so whisper-cli is on your PATH";

export async function captionSetup(): Promise<{
  ready: boolean;
  whisper: boolean;
  whisper_hint?: string;
  models: Record<SpeechModel, boolean>;
  download_mb: Record<SpeechModel, number>;
  languages: typeof CAPTION_LANGUAGES;
  models_dir: string;
}> {
  const whisper = await run(WHISPER, ["--help"]).then(
    () => true,
    (err: RunError) => err.code !== "ENOENT",
  );
  const forced = Boolean(process.env.FLOW_MCP_WHISPER_MODEL);
  const models = { english: forced || Boolean(installed("english")), other: forced || Boolean(installed("other")), detect: forced || Boolean(installed("detect")), vad: Boolean(installed("vad")) };
  const download_mb = { english: SPEECH_MODELS.english.mb, other: SPEECH_MODELS.other.mb, detect: SPEECH_MODELS.detect.mb, vad: SPEECH_MODELS.vad.mb };
  return { ready: whisper, whisper, whisper_hint: whisper ? undefined : WHISPER_HINT, models, download_mb, languages: CAPTION_LANGUAGES, models_dir: MODEL_DIR };
}

const fetching = new Map<SpeechModel, Promise<string>>();
function fetchModel(kind: SpeechModel): Promise<string> {
  const { file, mb, purpose } = SPEECH_MODELS[kind];
  const pending = fetching.get(kind);
  if (pending) return pending;
  const job = (async () => {
    const dest = join(MODEL_DIR, file);
    if (existsSync(dest)) return dest;
    mkdirSync(MODEL_DIR, { recursive: true });
    const part = `${dest}.part`;
    await run("curl", ["-L", "--fail", "--silent", "--show-error", "--connect-timeout", "20", "--retry", "2", "-o", part, `${process.env.FLOW_MCP_MODEL_BASE || !("base" in SPEECH_MODELS[kind]) ? MODEL_BASE : (SPEECH_MODELS[kind] as { base: string }).base}/${file}`], BIG).catch((err: RunError) => {
      rmSync(part, { force: true });
      throw new Error(err.code === "ENOENT" ? "curl is not installed" : String(err.stderr || err.message).trim().split("\n").at(-1));
    });
    if (statSync(part).size < mb * 0.9e6) {
      rmSync(part, { force: true });
      throw new Error("it arrived incomplete");
    }
    renameSync(part, dest);
    return dest;
  })()
    .catch((e: Error) => {
      throw new Error(
        `Captions need a speech model ${purpose}, downloaded once (${mb} MB), and the download failed: ${e.message}. Check the internet connection and try again, or put ${file} in ${MODEL_DIR} yourself.`,
      );
    })
    .finally(() => fetching.delete(kind));
  fetching.set(kind, job);
  return job;
}

interface WhisperJson {
  transcription: { offsets: { from: number; to: number }; tokens?: { text: string; offsets: { from: number; to: number } }[] }[];
  result?: { language?: string };
}

function wordsFromTokens(json: WhisperJson, lang: string): Word[] {
  const words: Word[] = [];
  if (UNSPACED.has(lang)) {
    let text = "";
    const at: { start: number; end: number }[] = [];
    for (const seg of json.transcription) {
      for (const t of seg.tokens ?? []) {
        if (/^\s*\[_/.test(t.text)) continue;
        const [from, to] = [t.offsets.from / 1000, t.offsets.to / 1000];
        const chars = [...t.text];
        chars.forEach((c, i) => {
          text += c;
          for (let k = 0; k < c.length; k++) at.push({ start: from + ((to - from) * i) / chars.length, end: from + ((to - from) * (i + 1)) / chars.length });
        });
      }
      text += " ";
      at.push(at.at(-1) ?? { start: 0, end: 0 });
    }
    for (const w of segmentWords(text, lang)) words.push({ text: w.text, start: at[w.from].start, end: at[w.to - 1].end });
  } else {
    let opener = "";
    for (const seg of json.transcription) {
      for (const t of seg.tokens ?? []) {
        if (/^\s*\[_/.test(t.text)) continue;
        const clean = t.text.trim();
        if (!clean) continue;
        const last = words.at(-1);
        if (OPENER.test(clean)) opener += clean;
        else if (last && !opener && (!/^\s/.test(t.text) || CLOSER.test(clean))) {
          last.text += clean;
          last.end = t.offsets.to / 1000;
        } else {
          words.push({ text: opener + clean, start: t.offsets.from / 1000, end: t.offsets.to / 1000 });
          opener = "";
        }
      }
    }
  }
  return words.filter((w) => !/^[[(♪*（].*[\])♪*）]$|^♪+$/.test(w.text));
}

async function detectLanguage(wav: string): Promise<string> {
  const model = installed("detect") ?? (await fetchModel("detect"));
  const { stdout, stderr } = await run(WHISPER, ["-m", model, "-f", wav, "-l", "auto", "-dl", "-t", THREADS], BIG).catch(whisperFailed);
  const lang = /auto-detected language: ([a-z]+)/.exec(`${stderr}${stdout}`)?.[1];
  if (!lang) throw new Error("Couldn't tell which language is spoken. Pick the language and try again.");
  return lang;
}

function whisperFailed(err: RunError): never {
  if (err.code === "ENOENT") throw new Error(`Captions need whisper.cpp to hear the words. Install it: ${WHISPER_HINT}.`);
  throw new Error(`whisper.cpp could not read the sound: ${String(err.stderr ?? err.message).trim().split("\n").at(-1)}`);
}

const VAD_SEGMENTS = process.env.FLOW_MCP_WHISPER_VAD ?? WHISPER.replace(/whisper-cli(\.exe)?$/, "whisper-vad-speech-segments$1");
const FRAME = 0.05;

function loudness(wav: string): number[] {
  const buf = readFileSync(wav);
  const data = buf.indexOf("data") + 8;
  const step = Math.round(16000 * FRAME);
  const out: number[] = [];
  for (let at = data; at + step * 2 <= buf.length; at += step * 2) {
    let sum = 0;
    for (let i = 0; i < step; i++) sum += buf.readInt16LE(at + i * 2) ** 2;
    out.push(10 * Math.log10(sum / step / 32768 ** 2 + 1e-12));
  }
  return out;
}

async function voiceSpans(wav: string): Promise<[number, number, number][]> {
  const vad = installed("vad") ?? (await fetchModel("vad"));
  const { stdout, stderr } = await run(VAD_SEGMENTS, ["-vm", vad, "-f", wav], BIG);
  const pick = (t: string) => [...t.matchAll(/start = ([\d.]+), end = ([\d.]+)/g)].map((m) => [Number(m[1]) / 100, Number(m[2]) / 100]);
  const found = (pick(stdout).length ? pick(stdout) : pick(stderr)).filter(([a, b], i, all) => b > a && (i === 0 || a >= all[i - 1][0]));
  const spans: [number, number, number][] = [];
  for (const [from, to] of found) {
    const last = spans[spans.length - 1];
    if (last && from - last[1] < 0.4) last[1] = to + 0.3;
    else spans.push([Math.max(last ? last[1] : 0, from - 0.3), to + 0.3, from]);
  }
  if (spans.length && spans[0][0] < 2) {
    const level = loudness(wav);
    const quiet = [...level].sort((x, y) => x - y)[Math.floor(level.length / 5)] ?? -60;
    const onset = spans[0][2];
    let spike = level.findIndex((v) => v > quiet + 18) * FRAME;
    if (spike < 0 || spike > onset) spike = onset;
    spans[0] = [Math.max(0, spike - 0.2), spans[0][1], Math.max(0, spike - 0.05)];
  }
  return spans;
}

async function speechSpans(wav: string): Promise<[number, number][]> {
  const { stderr } = await run(FFMPEG, ["-v", "info", "-i", wav, "-af", "silencedetect=noise=-40dB:d=0.6", "-f", "null", "-"], BIG);
  const total = Number(stderr.match(/Duration: (\d+):(\d+):([\d.]+)/)?.slice(1).reduce((t, v) => t * 60 + Number(v), 0) ?? 0);
  const quiet = [...stderr.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const spans: [number, number][] = [];
  let at = 0;
  for (const [a, b] of quiet) {
    if (a - at > 0.2) spans.push([Math.max(0, at - 0.15), a + 0.15]);
    at = b;
  }
  if (total - at > 0.2) spans.push([Math.max(0, at - 0.15), total]);
  return spans.length ? spans : [[0, total]];
}

export async function transcribe(video: string, language = "auto"): Promise<Transcript> {
  const info = await probe(video, false);
  if (!info.audio) throw new Error(`"${basename(video)}" has no sound, so there are no words to caption.`);
  const asked = language.trim().toLowerCase() || "auto";
  if (!/^(auto|[a-z]{2,3})$/.test(asked)) throw new Error(`"${language}" isn't a language code. Use a code such as en, es or ja, or auto.`);
  const st = statSync(video);
  const voice = video.replace(/\.\w+$/, "") + "-voice.wav";
  const voiceLength = existsSync(voice) ? (await probe(voice, false).catch(() => ({ duration: 0 }))).duration : 0;
  const clean = voiceLength > 0 && voiceLength <= info.duration + 1 ? voice : undefined;
  const vst = clean ? statSync(clean) : undefined;
  const cacheFile = (...parts: string[]) =>
    join(CACHE_DIR, `${createHash("sha1").update([video, st.size, st.mtimeMs, ...(vst ? [clean!, vst.size, vst.mtimeMs] : []), "spans-v7", ...parts].join("|")).digest("hex").slice(0, 16)}.json`);
  const keep = (t: Transcript, ...files: (string | undefined)[]) => {
    mkdirSync(CACHE_DIR, { recursive: true });
    for (const f of files) if (f) writeFileSync(f, JSON.stringify(t));
    return t;
  };
  const autoFile = asked === "auto" ? cacheFile("auto") : undefined;
  if (autoFile && existsSync(autoFile)) return JSON.parse(readFileSync(autoFile, "utf8")) as Transcript;

  const work = mkdtempSync(join(tmpdir(), "flow-captions-"));
  const wav = join(work, "audio.wav");
  const extract = () => run(FFMPEG, ["-v", "error", "-y", "-i", clean ?? video, "-vn", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wav], BIG);
  try {
    let lang = asked;
    if (lang === "auto" && !process.env.FLOW_MCP_WHISPER_MODEL) {
      await extract();
      lang = await detectLanguage(wav);
    }
    const model = await modelFor(lang);
    if (basename(model).includes(".en.")) lang = "en";
    const cached = cacheFile(basename(model), lang);
    if (existsSync(cached)) return keep(JSON.parse(readFileSync(cached, "utf8")) as Transcript, autoFile);
    if (!existsSync(wav)) await extract();
    const listen = async (file: string, out: string) => {
      await run(WHISPER, ["-m", model, "-f", file, "-l", lang, "-t", THREADS, "-ojf", "-of", out, "-np"], BIG).catch(whisperFailed);
      if (!existsSync(out + ".json")) throw new Error(`whisper.cpp could not read the sound in "${basename(video)}".`);
      return JSON.parse(readFileSync(out + ".json", "utf8")) as WhisperJson;
    };
    let heard = lang;
    let words: Word[] = [];
    const spans = clean ? await speechSpans(wav) : await voiceSpans(wav).catch(() => undefined);
    if (spans?.length) {
      for (const [i, [from, to, onset]] of spans.entries()) {
        const part = join(work, `part-${i}.wav`);
        await run(FFMPEG, ["-v", "error", "-y", "-ss", from.toFixed(3), "-t", (to - from).toFixed(3), "-i", wav, "-c:a", "pcm_s16le", part], BIG);
        const json = await listen(part, join(work, `part-${i}`));
        heard = json.result?.language ?? heard;
        const floor = onset ?? 0;
        words.push(...wordsFromTokens(json, heard).map((w) => ({ ...w, start: Math.max(w.start + from, floor), end: Math.max(w.end + from, floor + 0.05) })));
      }
    } else {
      const json = await listen(wav, join(work, "words"));
      heard = json.result?.language ?? lang;
      words = wordsFromTokens(json, heard);
    }
    if (!words.length) throw new Error(`No speech was heard in "${basename(video)}".`);
    return keep({ words, text: words.map((w) => w.text).join(joiner(heard)), language: heard, model: basename(model) }, cached, autoFile);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
