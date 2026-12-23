import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { writeAtomic } from "./config.mjs";

export const CUSTOM_CATALOG_PATH = path.join(os.homedir(), ".agents", "cross-delegate-catalog.json");
const OLLAMA_CACHE_PATH = path.join(os.homedir(), ".agents", "cross-delegate-ollama-cache.json");

function readOllamaCache() {
  try {
    if (!fs.existsSync(OLLAMA_CACHE_PATH)) return null;
    const data = JSON.parse(fs.readFileSync(OLLAMA_CACHE_PATH, "utf8"));
    return Array.isArray(data?.models) && data.models.length ? data : null;
  } catch {
    return null;
  }
}

function writeOllamaCache(models) {
  try {
    fs.mkdirSync(path.dirname(OLLAMA_CACHE_PATH), { recursive: true });
    writeAtomic(OLLAMA_CACHE_PATH, JSON.stringify({ models, fetchedAt: Date.now() }, null, 2) + "\n");
  } catch {}
}

export const BASE_PROVIDERS = {
  antigravity: {
    id: "antigravity",
    label: "Antigravity",
    tone: "sapphire",
    optionKey: "thought_level",
    optionLabel: "Thinking",
    optionValues: ["low", "medium", "high", "xhigh"],
    models: [
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
      { id: "gemini-helium", label: "Gemini Helium" },
      { id: "gemini-4-carbon", label: "Gemini 4 Carbon" },
      { id: "gemini-4-neon", label: "Gemini 4 Neon" }
    ]
  },
  claudeAgent: {
    id: "claudeAgent",
    label: "Claude CLI",
    tone: "terracotta",
    optionKey: "effort",
    optionLabel: "Effort",
    optionValues: ["low", "medium", "high", "xhigh", "max", "ultrathink"],
    models: [
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-sonnet-5-6", label: "Claude Sonnet 5.6" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
      { id: "claude-opus-5-6", label: "Claude Opus 5.6" },
      { id: "claude-fable-5-2", label: "Claude Fable 5.2" }
    ]
  },
  codex: {
    id: "codex",
    label: "ChatGPT / Codex",
    tone: "sage",
    optionKey: "reasoning_effort",
    optionLabel: "Reasoning",
    optionValues: ["low", "medium", "high"],
    models: [
      { id: "gpt-5.4", label: "GPT-5.4" },
      { id: "gpt-5.4-mini", label: "GPT-5.4 Mini" },
      { id: "o4-mini", label: "o4-mini" },
      { id: "codex-mini", label: "Codex Mini" }
    ]
  },
  opencode: {
    id: "opencode",
    label: "OpenCode",
    tone: "plum",
    optionKey: "effort",
    optionLabel: "Effort",
    optionValues: ["low", "medium", "high"],
    models: [
      { id: "default", label: "OpenCode Default" },
      { id: "anthropic/claude-sonnet-5-5", label: "Anthropic Sonnet 5.5" },
      { id: "openai/gpt-5.4", label: "OpenAI GPT-5.4" },
      { id: "google/gemini-4-neon", label: "Google Gemini 4 Neon" }
    ]
  },
  openclaw: {
    id: "openclaw",
    label: "OpenClaw",
    tone: "amber",
    optionKey: "effort",
    optionLabel: "Effort",
    optionValues: ["low", "medium", "high"],
    models: [
      { id: "default", label: "OpenClaw Default" },
      { id: "fast", label: "OpenClaw Fast" },
      { id: "reasoning", label: "OpenClaw Reasoning" }
    ]
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Local)",
    tone: "slate",
    optionKey: "think",
    optionLabel: "Think",
    optionValues: ["false", "true"],
    models: [],
    online: false
  }
};

function fetchOllamaModels(timeoutMs = 900) {
  // OLLAMA_HOST may be host:port (Ollama's documented form) with no scheme; http.get would throw on that.
  // 0.0.0.0 / :: is a server bind address, not a valid client target on Windows; map it to 127.0.0.1.
  let rawHost = (process.env.OLLAMA_HOST || "localhost:11434").trim();
  rawHost = rawHost.replace(/^(https?:\/\/)?(0\.0\.0\.0|\[::\]|::)(?::|$)/i, (_, s, _h) => `${s || ""}127.0.0.1${rawHost.includes(":") ? ":" : ""}`).replace(/:+$/, "");
  const withPort = /:\d+\/?$/.test(rawHost) ? rawHost : `${rawHost}:11434`;
  const base = (/^https?:\/\//i.test(withPort) ? withPort : `http://${withPort}`).replace(/\/+$/, "");
  return new Promise((resolve) => {
    const req = http.get(`${base}/api/tags`, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve({ online: false, models: [] });
        return;
      }
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => {
        try {
          const parsed = JSON.parse(raw);
          const list = (parsed.models || []).map((m) => ({
            id: m.name,
            label: m.name
          }));
          resolve({ online: true, models: list });
        } catch {
          resolve({ online: false, models: [] });
        }
      });
    });
    req.on("error", () => resolve({ online: false, models: [] }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ online: false, models: [] });
    });
  });
}

function readCustomCatalog() {
  try {
    if (!fs.existsSync(CUSTOM_CATALOG_PATH)) return null;
    return JSON.parse(fs.readFileSync(CUSTOM_CATALOG_PATH, "utf8"));
  } catch {
    return null;
  }
}

export async function discoverCatalog() {
  const catalog = structuredClone(BASE_PROVIDERS);
  const ollama = await fetchOllamaModels();
  catalog.ollama.online = ollama.online;
  if (ollama.online && ollama.models.length) {
    writeOllamaCache(ollama.models);
    catalog.ollama.models = ollama.models;
    catalog.ollama.cached = false;
  } else {
    const cached = readOllamaCache();
    catalog.ollama.models = cached
      ? cached.models
      : [{ id: "qwen4", label: "qwen4 (fallback)" }];
    catalog.ollama.cached = !!cached;
    if (cached?.fetchedAt) catalog.ollama.fetchedAt = cached.fetchedAt;
  }

  const custom = readCustomCatalog();
  if (custom && typeof custom === "object") {
    for (const [id, entry] of Object.entries(custom)) {
      if (!entry || typeof entry !== "object") continue;
      if (!catalog[id]) {
        catalog[id] = {
          id,
          label: entry.label || id,
          tone: entry.tone || "slate",
          optionKey: entry.optionKey || "effort",
          optionLabel: entry.optionLabel || "Effort",
          optionValues: entry.optionValues || ["low", "medium", "high"],
          models: Array.isArray(entry.models) ? entry.models : []
        };
      } else {
        if (Array.isArray(entry.models) && entry.models.length) {
          const seen = new Set(catalog[id].models.map((m) => m.id));
          for (const m of entry.models) {
            if (m?.id && !seen.has(m.id)) {
              catalog[id].models.push({ id: m.id, label: m.label || m.id });
              seen.add(m.id);
            }
          }
        }
        if (Array.isArray(entry.optionValues) && entry.optionValues.length) {
          catalog[id].optionValues = entry.optionValues;
        }
      }
    }
  }
  return catalog;
}
