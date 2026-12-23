// Visual frame analysis and corner-watermark removal helpers for assemble.ts.
import { execFile } from "node:child_process";
import { mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const FFMPEG = process.env.FLOW_MCP_FFMPEG ?? "ffmpeg";

// Fine detail in one frame (variance of a Laplacian over a 480x270 grey copy). Comparable between clips, not absolute.
async function sharpness(file: string, at: number, sigma = 0): Promise<number> {
  const { stdout } = await run(FFMPEG, [
    "-v", "error", "-ss", Math.max(0, at).toFixed(3), "-i", file, "-frames:v", "1",
    "-vf", `${sigma > 0 ? `gblur=sigma=${sigma.toFixed(2)},` : ""}scale=480:270,format=gray`, "-f", "rawvideo", "-",
  ], { encoding: "buffer", maxBuffer: 1 << 22 });
  const g = stdout as unknown as Buffer;
  const w = 480, h = 270;
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    sum += l; sq += l * l; n++;
  }
  return n ? sq / n - (sum / n) ** 2 : 0;
}

// A clip that continues another from its last frame often starts much SHARPER than that clip ends (Vids/Omni clips
// soften over their 10 s; a continuation is drawn from a crisp still), so the join pops even though the picture is the
// same (Three Tiers, 2026-10-31: 190 -> 330, the user saw "a skip frame"). soften_in starts the clip blurred to the
// previous clip's sharpness and lets it sharpen over that many seconds. Returns the blur to start from (0 = none).
export async function matchSoftness(prev: string, prevEnd: number, clip: string, from: number): Promise<number> {
  const target = await sharpness(prev, prevEnd - 0.05);
  if ((await sharpness(clip, from)) < target * 1.15) return 0;
  let best = 0, gap = Infinity;
  for (const sigma of [0.3, 0.45, 0.6, 0.8, 1.0, 1.3, 1.7, 2.2]) {
    const d = Math.abs((await sharpness(clip, from, sigma)) - target);
    if (d < gap) { gap = d; best = sigma; }
  }
  return best;
}

export interface WatermarkBox {
  cx: number;
  cy: number;
  r: number;
}

// The mark Google's video models put in the bottom-right corner (a four-point sparkle, 71 px at 1080p) sits in the
// same place in every frame while the picture moves under it. Sample frames from every clip at the film's size, keep
// each pixel's darkest value (a low percentile, so a clip without the mark cannot erase it), and the mark is what stays
// brighter than its surroundings. It is masked as a filled four-point star (its centre is see-through and barely
// differs from the background) and painted out with removelogo, which fills it from the pixels around it.
export async function watermarkMask(
  samples: { file: string; at: number; vf: string }[],
  width: number,
  height: number,
  out: string,
  margin = 0,
): Promise<WatermarkBox | null> {
  const x0 = Math.floor(width * 0.7), y0 = Math.floor(height * 0.65);
  const w = width - x0, h = height - y0;
  const frames: Buffer[] = [];
  for (const sm of samples) {
    const { stdout } = await run(FFMPEG, [
      "-v", "error", "-ss", Math.max(0, sm.at).toFixed(3), "-i", sm.file, "-frames:v", "1",
      "-vf", `${sm.vf},crop=${w}:${h}:${x0}:${y0},format=gray`, "-f", "rawvideo", "-",
    ], { encoding: "buffer", maxBuffer: 1 << 24 }).catch(() => ({ stdout: Buffer.alloc(0) }));
    const b = stdout as unknown as Buffer;
    if (b.length === w * h) frames.push(b);
  }
  if (frames.length < 8) return null;
  const k = Math.floor(frames.length * 0.05);
  const low = new Float64Array(w * h);
  const col = new Array<number>(frames.length);
  for (let i = 0; i < w * h; i++) {
    for (let f = 0; f < frames.length; f++) col[f] = frames[f][i];
    col.sort((p, q) => p - q);
    low[i] = col[k];
  }
  // Brighter than the local average of that darkest-value picture by a clear margin.
  const sat = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sat[(y + 1) * (w + 1) + x + 1] = low[y * w + x] + sat[y * (w + 1) + x + 1] + sat[(y + 1) * (w + 1) + x] - sat[y * (w + 1) + x];
  const box = (x: number, y: number, r: number) => {
    const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(w, x + r + 1), d = Math.min(h, y + r + 1);
    return (sat[d * (w + 1) + c] - sat[b * (w + 1) + c] - sat[d * (w + 1) + a] + sat[b * (w + 1) + a]) / ((c - a) * (d - b));
  };
  // Other bright, steady things in the corner (a white wall that several clips share) pass too, so the mark is taken
  // as the densest cluster: the window of about its size holding the most such pixels.
  const hit = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (low[y * w + x] - box(x, y, 15) > 45) hit[y * w + x] = 1;
  // By the SHORT side: on a vertical film height / 1080 made the window 178 px, spurious bright points widened the box,
  // and part of the mark stayed behind.
  const scale = Math.min(width, height) / 1080;
  const win = Math.round(100 * scale);
  const hs = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hs[(y + 1) * (w + 1) + x + 1] = hit[y * w + x] + hs[y * (w + 1) + x + 1] + hs[(y + 1) * (w + 1) + x] - hs[y * (w + 1) + x];
  let best = 0, bx = 0, by = 0;
  for (let y = 0; y + win <= h; y += 2) for (let x = 0; x + win <= w; x += 2) {
    const c = hs[(y + win) * (w + 1) + x + win] - hs[y * (w + 1) + x + win] - hs[(y + win) * (w + 1) + x] + hs[y * (w + 1) + x];
    if (c > best) { best = c; bx = x; by = y; }
  }
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = by; y < by + win; y++) for (let x = bx; x < bx + win; x++) {
    if (hit[y * w + x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  const bw = maxX - minX + 1, bh = maxY - minY + 1;
  if (process.env.FLOW_MCP_DEBUG) console.error("watermark", { frames: frames.length, best, box: [x0 + minX, x0 + maxX, y0 + minY, y0 + maxY] });
  if (best < 30 * scale * scale || maxX < 0 || bw < 20 * scale || bw > 160 * scale || Math.abs(bw - bh) > 0.3 * Math.max(bw, bh)) return null;
  const cx = x0 + (minX + maxX) / 2, cy = y0 + (minY + maxY) / 2, r = Math.max(bw, bh) / 2 + 3 + 3 * scale + margin * scale;
  const mask = Buffer.alloc(width * height);
  for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) {
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    // A slightly fattened astroid (|x|^2/3 + |y|^2/3 <= 1): the sparkle's shape with its concave sides.
    const ax = Math.abs(x - cx) / r, ay = Math.abs(y - cy) / r;
    if (margin > 0 ? ax + ay <= 1 : Math.cbrt(ax * ax) + Math.cbrt(ay * ay) <= 1.15) mask[y * width + x] = 255;
  }
  writeFileSync(out, Buffer.concat([Buffer.from(`P5\n${width} ${height}\n255\n`), mask]));
  return { cx, cy, r };
}

// A clip animated from the last frame of the one before can carry a SECOND, drifting copy of the mark for a moment
// (Last Train, 2026-11-06: beside the real one at 12.0-12.5 s and 20.0 s, up to 60 px to its right), which the fixed
// mask misses while the note says "painted out". After painting, the mark's own band is scanned every frame for
// anything still much brighter than its surroundings, and only those moments get the mark-shaped fill over the leftover.
// Floor reflections sit below the band, so they are not mistaken for marks.
async function ghostMarks(file: string, width: number, height: number, mark: WatermarkBox): Promise<{ at: number; to: number; x: number; y: number }[]> {
  const scale = Math.min(width, height) / 1080;
  const pad = Math.round(90 * scale);
  const x0 = Math.max(0, Math.round(mark.cx - mark.r - pad)), x1 = Math.min(width, Math.round(mark.cx + mark.r + pad));
  const y0 = Math.max(0, Math.round(mark.cy - mark.r)), y1 = Math.min(height, Math.round(mark.cy + mark.r));
  const w = x1 - x0, h = y1 - y0, fps = 24;
  const { stdout } = await run(FFMPEG, ["-v", "error", "-i", file, "-vf", `fps=${fps},crop=${w}:${h}:${x0}:${y0},format=gray`, "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1 << 30 })
    .catch(() => ({ stdout: Buffer.alloc(0) }));
  const all = stdout as unknown as Buffer;
  const n = Math.floor(all.length / (w * h));
  const r = Math.round(15 * scale);
  const hits: { t: number; x: number; y: number }[] = [];
  for (let f = 0; f < n; f++) {
    const fr = all.subarray(f * w * h, (f + 1) * w * h);
    const sat = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sat[(y + 1) * (w + 1) + x + 1] = fr[y * w + x] + sat[y * (w + 1) + x + 1] + sat[(y + 1) * (w + 1) + x] - sat[y * (w + 1) + x];
    let count = 0, sx = 0, sy = 0, minX = w, maxX = -1, minY = h, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(w, x + r + 1), d = Math.min(h, y + r + 1);
      const mean = (sat[d * (w + 1) + c] - sat[b * (w + 1) + c] - sat[d * (w + 1) + a] + sat[b * (w + 1) + a]) / ((c - a) * (d - b));
      if (fr[y * w + x] - mean > 38) { count++; sx += x; sy += y; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const markLike = bw >= mark.r * 0.8 && bh >= mark.r * 0.8 && bw <= mark.r * 3.2 && Math.abs(bw - bh) <= 0.5 * Math.max(bw, bh);
    const level = Math.abs(y0 + sy / Math.max(1, count) - mark.cy) < mark.r * 0.5;
    if (count > 150 * scale * scale && markLike && level) hits.push({ t: f / fps, x: x0 + sx / count, y: y0 + sy / count });
  }
  const near = 8 * scale;
  const spans: { at: number; to: number; x: number; y: number; n: number }[] = [];
  for (const h2 of hits) {
    const last = spans.at(-1);
    if (last && h2.t - last.to <= 0.3 && Math.hypot(h2.x - last.x / last.n, h2.y - last.y / last.n) < near) {
      last.to = h2.t; last.x += h2.x; last.y += h2.y; last.n++;
      continue;
    }
    spans.push({ at: h2.t, to: h2.t, x: h2.x, y: h2.y, n: 1 });
  }
  return spans.map((sp) => ({ at: Math.max(0, sp.at - 0.07), to: sp.to + 1 / fps + 0.07, x: sp.x / sp.n, y: sp.y / sp.n }));
}

export async function paintGhostMarks(output: string, width: number, height: number, markBox: WatermarkBox): Promise<string | undefined> {
  const ghosts = await ghostMarks(output, width, height, markBox);
  if (!ghosts.length) return undefined;
  const dir = mkdtempSync(join(tmpdir(), "flow-ghost-"));
  const R = markBox.r + 6 * (Math.min(width, height) / 1080);
  const steps = ghosts.map((g, n) => {
    const mask = Buffer.alloc(width * height);
    for (let y = Math.floor(g.y - R - 2); y <= Math.ceil(g.y + R + 2); y++) for (let x = Math.floor(g.x - R - 2); x <= Math.ceil(g.x + R + 2); x++) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const ax = Math.abs(x - g.x) / R, ay = Math.abs(y - g.y) / R;
      if (Math.cbrt(ax * ax) + Math.cbrt(ay * ay) <= 1.15) mask[y * width + x] = 255;
    }
    const file = join(dir, `ghost-${n}.pgm`);
    writeFileSync(file, Buffer.concat([Buffer.from(`P5\n${width} ${height}\n255\n`), mask]));
    return `removelogo=filename=${file.replace(/[\\:']/g, "\\$&")}:enable='between(t,${g.at.toFixed(2)},${g.to.toFixed(2)})'`;
  });
  const fixed = output.replace(/\.mp4$/, "") + "-ghosts.mp4";
  try {
    await run(FFMPEG, ["-y", "-v", "error", "-i", output, "-vf", steps.join(","), "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", fixed], { maxBuffer: 32 * 1024 * 1024 });
    renameSync(fixed, output);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return `watermark painted out, plus ${ghosts.length} brief second cop${ghosts.length === 1 ? "y" : "ies"} at ${ghosts.map((g) => `${g.at.toFixed(1)}-${g.to.toFixed(1)} s`).join(", ")}`;
}
