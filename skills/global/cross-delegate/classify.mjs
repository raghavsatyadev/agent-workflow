import http from "node:http";
import path from "node:path";
import { loadConfig } from "./config.mjs";

const VALID_TIERS = new Set(["trivial", "easy", "medium", "hard"]);

function askOllama(model, taskText, timeoutMs = 4500) {
  const base = (process.env.OLLAMA_HOST || "http://localhost:11434").replace(/\/+$/, "");
  const url = new URL(`${base}/api/generate`);
  const prompt = [
    "Classify this software engineering task into exactly ONE word: trivial, easy, medium, or hard.",
    "- trivial: yes/no check, 1-line edit, typo, tiny lookup",
    "- easy: clear spec, mechanical edit in 1-2 files",
    "- medium: standard feature, moderate logic across a few files",
    "- hard: complex architecture, tricky debugging, deep multi-file refactor",
    `Task: ${taskText.slice(0, 1200)}`,
    "Answer (one word):"
  ].join("\n");

  const payload = JSON.stringify({
    model,
    prompt,
    stream: false,
    think: false,
    options: { temperature: 0, num_predict: 8 }
  });

  return new Promise((resolve) => {
    const req = http.request(
      url,
      {
        method: "POST",
        timeout: timeoutMs,
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return resolve(null);
        }
        let raw = "";
        res.on("data", (c) => { raw += c; });
        res.on("end", () => {
          try {
            const text = String(JSON.parse(raw).response || "").trim().toLowerCase();
            const match = text.match(/\b(trivial|easy|medium|hard)\b/);
            resolve(match && VALID_TIERS.has(match[1]) ? match[1] : null);
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on("error", () => resolve(null));
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.write(payload);
    req.end();
  });
}

export async function classifyTask(taskText) {
  const cfg = loadConfig();
  const cls = cfg.classifier || { mode: "lead", model: "nimble:latest" };
  if (cls.mode === "manual") return { tier: null, mode: "manual", source: "ask-user" };
  if (cls.mode !== "local") return { tier: null, mode: "lead", source: "lead-model" };

  const tier = await askOllama(cls.model || "nimble:latest", taskText);
  if (tier) return { tier, mode: "local", source: `ollama:${cls.model || "nimble:latest"}` };
  return { tier: null, mode: "lead", source: "fallback-lead" };
}

if (process.argv[1] && path.basename(process.argv[1]) === "classify.mjs") {
  const text = process.argv.slice(2).join(" ").trim();
  if (!text) {
    console.error("Usage: node classify.mjs <task description>");
    process.exit(2);
  }
  console.log(JSON.stringify(await classifyTask(text), null, 2));
}
