// Shared types, constants, language helpers, and media probing for captions.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { promisify } from "node:util";

import { HOME_DIR } from "./chrome.js";
import { FFMPEG_HINT } from "./platform.js";

export const run = promisify(execFile);
export const FFMPEG = process.env.FLOW_MCP_FFMPEG ?? "ffmpeg";
export const FFPROBE = process.env.FLOW_MCP_FFPROBE ?? "ffprobe";
export const WHISPER = process.env.FLOW_MCP_WHISPER ?? "whisper-cli";
export const CACHE_DIR = join(HOME_DIR, "captions");
export const MODEL_DIR = join(HOME_DIR, "models");
export const BIG = { maxBuffer: 64 * 1024 * 1024 };
export type RunError = NodeJS.ErrnoException & { stderr?: string };

export interface Word {
  text: string;
  start: number;
  end: number;
  // A line break typed before this word in the panel: start a new caption here.
  br?: boolean;
}

export interface Transcript {
  words: Word[];
  text: string;
  language: string;
  model: string;
}

export const CAPTION_STYLES = {
  bold: { label: "Bold pop", blurb: "Big capitals, a few words at a time; the word being said lights up", maxWords: 3, highlight: true, pop: true, color: "#FFE135", letters: "capitals" },
  highlight: { label: "Highlight", blurb: "The word being said sits on a coloured block", maxWords: 4, highlight: true, pop: false, color: "#7C3AED", letters: "as_said" },
  reveal: { label: "Word by word", blurb: "Each word appears the moment it is said", maxWords: 5, highlight: true, pop: false, color: "#FFFFFF", letters: "as_said" },
  clean: { label: "Clean", blurb: "Classic subtitles: easy to read, nothing moves", maxWords: 8, highlight: false, pop: false, color: "#FFFFFF", letters: "as_said" },
  boxed: { label: "Boxed", blurb: "White words on a dark band, readable over anything", maxWords: 7, highlight: false, pop: false, color: "#FFFFFF", letters: "as_said" },
} as const;
export type CaptionStyle = keyof typeof CAPTION_STYLES;
export type CaptionPosition = "bottom" | "middle" | "top" | number;
export type CaptionSize = "small" | "medium" | "large" | number;
export type CaptionLetters = "as_said" | "capitals" | "lowercase";

export interface CaptionOptions {
  style: CaptionStyle;
  position: CaptionPosition;
  size: CaptionSize;
  color?: string;
  letters?: CaptionLetters;
  names?: string[];
  lead?: number;
  text?: string;
  language?: string;
  words?: Word[];
}

export interface CaptionResult {
  output: string;
  srt: string;
  captions: number;
  words: number;
  duration: number;
  transcript: string;
  language: string;
  model: string;
}

export const CAPTION_LANGUAGES = [
  ["en", "English"], ["es", "Español"], ["pt", "Português"], ["fr", "Français"], ["de", "Deutsch"], ["it", "Italiano"],
  ["nl", "Nederlands"], ["tr", "Türkçe"], ["pl", "Polski"], ["ru", "Русский"], ["uk", "Українська"], ["ar", "العربية"],
  ["he", "עברית"], ["fa", "فارسی"], ["hi", "हिन्दी"], ["ur", "اردو"], ["bn", "বাংলা"], ["ta", "தமிழ்"], ["id", "Bahasa Indonesia"],
  ["ms", "Bahasa Melayu"], ["tl", "Filipino"], ["vi", "Tiếng Việt"], ["th", "ไทย"], ["ja", "日本語"], ["zh", "中文"], ["yue", "粵語"],
  ["ko", "한국어"], ["sv", "Svenska"], ["da", "Dansk"], ["no", "Norsk"], ["fi", "Suomi"], ["el", "Ελληνικά"], ["cs", "Čeština"],
  ["ro", "Română"], ["hu", "Magyar"], ["ca", "Català"], ["sw", "Kiswahili"],
].map(([code, name]) => ({ code, name }));

export const UNSPACED = new Set(["ja", "zh", "yue", "th", "lo", "km", "my", "bo"]);
export const FULL_WIDTH = new Set(["ja", "zh", "yue", "ko"]);
export const RTL = new Set(["ar", "he", "fa", "ur", "yi", "ps", "sd", "ug"]);
export const joiner = (lang: string) => (UNSPACED.has(lang) ? "" : " ");
export const OPENER = /^[¿¡«“„‘‚(\[{「『（《〈]+$/;
export const CLOSER = /^[.,!?;:%)\]}"'»…\-。、，！？；：）」』》〉”’،؛؟।]/;
export const SENTENCE_END = /[.!?…。！？؟।]["')\]」』）”’]*$/;
export const CLAUSE_END = /[,;:，、；：،؛]$/;

export const lettersOf = (o: { style: CaptionStyle; letters?: CaptionLetters }): CaptionLetters => o.letters ?? CAPTION_STYLES[o.style].letters;
export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}']+/gu, "");

// Splits text written without spaces into words (Intl.Segmenter knows each language's dictionary), keeping punctuation
// with its word. from/to are positions in the text.
export function segmentWords(text: string, lang: string): { text: string; from: number; to: number }[] {
  const out: { text: string; from: number; to: number }[] = [];
  let open: { text: string; from: number } | undefined;
  for (const s of new Intl.Segmenter(lang, { granularity: "word" }).segment(text)) {
    const piece = s.segment.trim();
    if (!piece) continue;
    const to = s.index + s.segment.length;
    const last = out.at(-1);
    if (!s.isWordLike && OPENER.test(piece)) open = { text: (open?.text ?? "") + piece, from: open?.from ?? s.index };
    else if (!s.isWordLike && last && !open) {
      last.text += piece;
      last.to = to;
    } else {
      out.push({ text: (open?.text ?? "") + piece, from: open?.from ?? s.index, to });
      open = undefined;
    }
  }
  return out;
}

export async function probe(file: string, needPicture = true): Promise<{ width: number; height: number; duration: number; audio?: string }> {
  if (!existsSync(file)) throw new Error(`No video at ${file}.`);
  const { stdout } = await run(
    FFPROBE,
    ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:stream_side_data=rotation:stream_tags=rotate:format=duration", "-of", "json", file],
    BIG,
  ).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") throw new Error(`ffmpeg is not installed. Install it with: ${FFMPEG_HINT}`);
    throw new Error(`"${basename(file)}" isn't a playable video.`);
  });
  const data = JSON.parse(stdout) as {
    streams: { codec_type: string; codec_name?: string; width?: number; height?: number; side_data_list?: { rotation?: number }[]; tags?: { rotate?: string } }[];
    format: { duration?: string };
  };
  const v = data.streams.find((s) => s.codec_type === "video");
  if (!needPicture && !v) return { width: 0, height: 0, duration: Number(data.format.duration ?? 0), audio: data.streams.find((s) => s.codec_type === "audio")?.codec_name };
  if (!v?.width || !v.height) throw new Error(`"${basename(file)}" has no picture to put captions on.`);
  // Phone videos are often stored sideways with a rotation flag; ffmpeg turns them upright, so measure them upright.
  const rotation = Math.abs(Number(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? v.tags?.rotate ?? 0)) % 180;
  const [width, height] = rotation === 90 ? [v.height, v.width] : [v.width, v.height];
  return { width, height, duration: Number(data.format.duration ?? 0), audio: data.streams.find((s) => s.codec_type === "audio")?.codec_name };
}
