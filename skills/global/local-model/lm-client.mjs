// Shared client for the Node hooks and tools (lm-rank, lm-diffcheck, lm-loop, lm-route, lm-compress,
// jg-local-proxy): one /v1/systemone call. Every failure returns null, so the caller does nothing;
// nothing here prints.
//
//   import { ask, yesno, choice } from "./lm-client.mjs";
//   await yesno(text, "Is this about X?")           -> 0.97 (P(yes)) | null
//   await choice(text, "Which?", { a: "...", b: "..." }) -> { choice: "a", p: 0.93 } | null
//       (p = probability of the chosen label)
//   await ask(text, { key: { type: "noul", instructions: "..." } }) -> answers object | null
//
// Backend: the local model (Nimble on Ollama) unless the main backend is Jev (backend() below) AND
// the caller passes { jev: true }. Gemini Decisions is used only when the caller passes
// { cloud: true } (or jev). Hooks pass neither, so they stay local and free; the tools a user or
// agent runs on purpose (lm-rank, lm-diffcheck, jgl) do. A failed cloud call falls back to the local
// model. An Ollama without /v1/systemone is asked through /api/chat (JSON mode) instead.
//
// Env, as for lm-ask: LM_BACKEND (local | jev; else ~/.local-model/backend, else local),
// LOCAL_MODEL_URL, LOCAL_MODEL_NAME, LOCAL_MODEL_MAX_BYTES, LOCAL_MODEL_KEEP_ALIVE,
// LOCAL_MODEL_HOOKS=0 (all off), LOCAL_MODEL_LOCAL=0 (no local model; legacy for LM_BACKEND=jev),
// JEV_API_KEY (else ~/.config/typesafe/api_key), JEV_URL, JEV_MODEL, JEV_MAX_BYTES,
// GEMINI_API_KEY (else ~/.config/google/gemini_api_key), GEMINI_DECISIONS=0 (disable overflow),
// GEMINI_DECISIONS_URL, GEMINI_DECISIONS_MODEL, GEMINI_DECISIONS_MAX_BYTES, GEMINI_OVERFLOW_BYTES.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const env = process.env;
const URL_ = (env.LOCAL_MODEL_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const BUDGET = Number(env.LOCAL_MODEL_MAX_BYTES || 16000);
const KEEP = env.LOCAL_MODEL_KEEP_ALIVE || "10m";
const HOME = os.homedir();
const read = (f) => {
  try {
    return fs.readFileSync(f, "utf8").trim();
  } catch {
    return "";
  }
};
const MODEL = env.LOCAL_MODEL_NAME || read(path.join(HOME, ".local-model", "model")) || "nimble";

// Main backend: LM_BACKEND, else the word in ~/.local-model/backend (written by lm-backend), else
// local. LOCAL_MODEL_LOCAL=0 is the older way to say jev.
export function backend() {
  const b = env.LM_BACKEND || read(path.join(HOME, ".local-model", "backend")) || (env.LOCAL_MODEL_LOCAL === "0" ? "jev" : "");
  return b === "jev" ? "jev" : "local";
}

// TypeSafe key: JEV_API_KEY when set (empty = none), else ~/.config/typesafe/api_key.
export function jevKey() {
  if (env.JEV_API_KEY !== undefined) return env.JEV_API_KEY.trim() || null;
  return read(path.join(HOME, ".config", "typesafe", "api_key")).replace(/\s+/g, "") || null;
}

// Google Gemini Decisions key: GEMINI_API_KEY when set (empty = none), else ~/.config/google/gemini_api_key.
export function geminiKey() {
  if (env.GEMINI_DECISIONS === "0") return null;
  if (env.GEMINI_API_KEY !== undefined) return env.GEMINI_API_KEY.trim() || null;
  return read(path.join(HOME, ".config", "google", "gemini_api_key")).replace(/\s+/g, "") || null;
}

// Centralized global disable flag (~/.local-model/disabled written by `lm-off --disable`,
// removed by `lm-on --enable`). LOCAL_MODEL_HOOKS=0 forces off; LOCAL_MODEL_HOOKS=1 forces on.
export const disabled = () =>
  env.LOCAL_MODEL_HOOKS === "0" ||
  (env.LOCAL_MODEL_HOOKS !== "1" && fs.existsSync(path.join(HOME, ".local-model", "disabled")));

// The local model's server answers (any HTTP reply counts).
export async function localUp() {
  if (disabled() || env.LOCAL_MODEL_LOCAL === "0") return false;
  try {
    await fetch(URL_, { signal: AbortSignal.timeout(800) });
    return true;
  } catch {
    return false;
  }
}

// Some backend can answer a call; jev and cloud as for targets().
export async function canAnswer({ jev = false, cloud = false } = {}) {
  if (disabled()) return false;
  if (jev && jevKey()) return true;
  if ((cloud || jev) && geminiKey()) return true;
  return localUp();
}

export const enabled = ({ cloud = false } = {}) =>
  !disabled() && (env.LOCAL_MODEL_LOCAL !== "0" || (cloud && Boolean(geminiKey())));

// Where to send a call, in order. jev: the caller allows Jev; cloud (or jev): it allows Gemini.
// Inputs larger than GEMINI_OVERFLOW_BYTES (default LOCAL_MODEL_MAX_BYTES = 16 KB) automatically
// route to Google Gemini Decisions (gemini-decision-2, up to ~800 KB / 262K tokens) when a local
// key exists, falling back to local Nimble (tail-truncated) if Gemini is unavailable.
export function targets({ jev = false, cloud = false, bytes = 0 } = {}) {
  if (disabled()) return [];
  const local = { name: "local", url: URL_, model: MODEL, key: null, budget: BUDGET };
  const gKey = cloud || jev ? geminiKey() : null;
  const gemini = gKey
    ? {
        name: "gemini",
        url: (env.GEMINI_DECISIONS_URL || "https://generativelanguage.googleapis.com/v1beta/decisions").replace(/\/$/, ""),
        model: env.GEMINI_DECISIONS_MODEL || "gemini-decision-2",
        key: gKey,
        budget: Number(env.GEMINI_DECISIONS_MAX_BYTES || 800000),
      }
    : null;
  const overflowBytes = Number(env.GEMINI_OVERFLOW_BYTES || BUDGET);
  const out = [];
  const jKey = jev && backend() === "jev" ? jevKey() : null;
  if (jKey) {
    out.push({
      name: "jev",
      url: (env.JEV_URL || "https://api.typesafe.ai").replace(/\/$/, ""),
      model: env.JEV_MODEL || "jev-latest",
      key: jKey,
      budget: Number(env.JEV_MAX_BYTES || 100000),
    });
  }
  if (gemini && bytes > overflowBytes) out.push(gemini);
  if (env.LOCAL_MODEL_LOCAL !== "0") out.push(local);
  if (gemini && bytes <= overflowBytes) out.push(gemini);
  return out;
}

let noSystemone = false; // this Ollama has no /v1/systemone: go straight to /api/chat

// Valid /v1/systemone reply, or the over-context error askOne retries on.
const usable = (text) => {
  if (/has \d+ tokens/.test(text)) return true;
  try {
    return Boolean(JSON.parse(text)?.answers);
  } catch {
    return false;
  }
};

// The same questions through Ollama's /api/chat in JSON mode. Returns a systemone-shaped answers
// object (choice -> { choice, probabilities }, noul -> { noul }) or null.
async function chatAnswers(t, body, timeoutMs) {
  const qs = Object.entries(body.questions || {});
  const lines = qs.map(([k, q]) =>
    q.type === "choice"
      ? `"${k}": exactly one label from ${JSON.stringify(Object.keys(q.criteria || {}))}. ${q.instructions}\n` +
        Object.entries(q.criteria || {}).map(([l, d]) => `  ${l}: ${d}`).join("\n")
      : `"${k}": a number from 0 to 1, the probability the answer is yes. ${q.instructions}`
  );
  const state = typeof body.state === "string" ? body.state : JSON.stringify(body.state);
  try {
    const r = await fetch(`${t.url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: t.model,
        stream: false,
        format: "json",
        think: false,
        keep_alive: KEEP,
        options: { temperature: 0 },
        messages: [
          { role: "system", content: `Answer about the text. Reply with one JSON object only, with these keys:\n${lines.join("\n")}` },
          { role: "user", content: state },
        ],
      }),
      signal: AbortSignal.timeout(Math.max(500, timeoutMs)),
    });
    if (!r.ok) return null;
    const o = JSON.parse((await r.json())?.message?.content || "");
    const out = {};
    for (const [k, q] of qs) {
      const v = String(o?.[k] ?? "").trim();
      if (q.type === "choice") {
        const label = Object.keys(q.criteria || {}).find((l) => l.toLowerCase() === v.toLowerCase());
        if (!label) return null;
        out[k] = { choice: label, probabilities: { [label]: 0.95 } };
      } else {
        const n = /^(yes|true)$/i.test(v) ? 0.95 : /^(no|false)$/i.test(v) ? 0.05 : v === "" ? NaN : Number(v);
        if (!Number.isFinite(n)) return null;
        out[k] = { noul: Math.min(1, Math.max(0, n)) };
      }
    }
    return out;
  } catch {
    return null;
  }
}

// One POST to a target. Returns the raw response text, or null on a network error or timeout.
// A local Ollama that lacks /v1/systemone (404, "does not support", or a reply without answers) is
// asked through /api/chat instead, and the result is returned as systemone JSON text.
export async function post(t, body, timeoutMs) {
  const end = Date.now() + Math.max(500, timeoutMs);
  const viaChat = async () => {
    const a = await chatAnswers(t, body, end - Date.now());
    return a ? JSON.stringify({ answers: a }) : null;
  };
  if (t.name === "local" && noSystemone) return viaChat();
  const headers = { "Content-Type": "application/json" };
  let endpoint;
  let payload;
  if (t.name === "gemini") {
    headers["x-goog-api-key"] = t.key;
    endpoint = t.url;
    payload = { model: t.model, input: body.state, questions: body.questions };
  } else {
    if (t.key) headers.Authorization = `Bearer ${t.key}`;
    else body = { keep_alive: KEEP, ...body };
    endpoint = `${t.url}/v1/systemone`;
    payload = { model: t.model, ...body };
  }
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(Math.max(500, timeoutMs)),
    });
    const text = await r.text();
    if (t.name === "gemini") geminiLog(text);
    else if (t.key) jevLog(text);
    if (t.name === "local" && (r.status === 404 || /does not support/i.test(text) || !usable(text))) {
      if (r.status === 404 || /does not support/i.test(text)) noSystemone = true;
      return (await viaChat()) ?? text;
    }
    return text;
  } catch {
    return null;
  }
}

// One line per Jev call in ~/.config/typesafe/usage.log (time, input tokens, caller), as
// local-model.sh does, so the spend is visible.
function jevLog(res) {
  const tok = /"input_tokens":(\d+)/.exec(res)?.[1] || "?";
  const f = path.join(HOME, ".config", "typesafe", "usage.log");
  const t = new Date().toISOString().replace("T", " ").slice(0, 19);
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.appendFileSync(f, `${t}\t${tok}\t${env.LOCAL_MODEL_CALLER || path.basename(process.argv[1] || "node")}\n`);
  } catch {}
}

// One line per Gemini Decisions call in ~/.config/google/decisions-usage.log.
function geminiLog(res) {
  const tok = /"(?:total_input_tokens|inputTokenCount)"\s*:\s*(\d+)/.exec(res)?.[1] || "?";
  const f = path.join(HOME, ".config", "google", "decisions-usage.log");
  const t = new Date().toISOString().replace("T", " ").slice(0, 19);
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.appendFileSync(f, `${t}\t${tok}\t${env.LOCAL_MODEL_CALLER || path.basename(process.argv[1] || "node")}\n`);
  } catch {}
}

// ASCII only (as local-model.sh does), CR dropped, tabs to spaces; the TAIL is kept.
const clean = (s) =>
  String(s)
    .replace(/\r/g, "")
    .replace(/\t/g, " ")
    .replace(/[^\n\x20-\x7e]/g, "?");

// One target: retries smaller when the server says the prompt has too many tokens.
async function askOne(t, all, questions, deadline) {
  let keep = t.budget - JSON.stringify(questions).length;
  if (keep < 1000) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await post(t, { state: all.slice(-keep), questions }, deadline - Date.now());
    if (res === null) return null;
    try {
      const j = JSON.parse(res);
      if (j.answers) {
        // Normalize Gemini Decisions `top_option` -> `choice` so all callers see one shape.
        for (const v of Object.values(j.answers)) {
          if (v && typeof v === "object" && v.choice === undefined && typeof v.top_option === "string") {
            v.choice = v.top_option;
          }
        }
        return j.answers;
      }
    } catch {}
    // Over the context: "prompt 0 has N tokens; expected 1-M tokens" -> cut to ~85% and retry.
    const n = /has (\d+) tokens/.exec(res)?.[1];
    const m = /expected \d*\D*(\d+)/.exec(res)?.[1];
    if (!n || !m) return null;
    keep = Math.floor((keep * Number(m) * 0.85) / Number(n));
    if (keep < 500) return null;
  }
  return null;
}

// { jev: true } lets the call use Jev when it is the main backend; { cloud: true } (or jev) lets it
// use Gemini Decisions. Cloud targets get at least 20 s.
export async function ask(text, questions, { timeoutMs = 10000, jev = false, cloud = false } = {}) {
  const all = clean(text);
  const start = Date.now();
  for (const t of targets({ jev, cloud, bytes: Buffer.byteLength(all) })) {
    const ms = t.key ? Math.max(timeoutMs, 20000) : timeoutMs;
    const a = await askOne(t, all, questions, Math.max(start + ms, Date.now() + 1000));
    if (a) return a;
  }
  return null;
}

export async function yesno(text, question, opts) {
  const a = await ask(text, { a: { type: "noul", instructions: question } }, opts);
  const v = a?.a?.noul;
  return typeof v === "number" ? v : null;
}

export async function choice(text, question, criteria, opts) {
  const a = await ask(text, { a: { type: "choice", instructions: question, criteria } }, opts);
  const c = a?.a?.choice;
  if (typeof c !== "string") return null;
  const p = a.a.probabilities?.[c];
  return { choice: c, p: typeof p === "number" ? p : null };
}

// Runs fn over items, `limit` at a time, keeping the order.
export async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// One tab-separated line in ~/.local-model/usage.log, like lm-ask. Never throws.
export async function usage(tool, ms, bytesIn, result, detail) {
  if (env.LOCAL_MODEL_USAGE_LOG === "0") return;
  const f = env.LOCAL_MODEL_USAGE_LOG_FILE || path.join(HOME, ".local-model", "usage.log");
  const flat = (s) => String(s).replace(/[\t\r\n]+/g, " ");
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.appendFileSync(f, [new Date().toISOString(), tool, ms, bytesIn, flat(result), process.cwd(), flat(detail)].join("\t") + "\n");
  } catch {}
}
