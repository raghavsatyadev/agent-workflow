#!/usr/bin/env node
// Detached Ollama model preloader invoked by lm-on so the warmup request survives
// Windows hook Job Object teardown (launched via Win32_Process.Create).
const [url, model, keepAlive] = process.argv.slice(2);
if (!url || !model) process.exit(0);

for (let i = 0; i < 30; i++) {
  try {
    const r = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(1000) });
    if (r.ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}

try {
  await fetch(`${url}/v1/systemone`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      keep_alive: keepAlive || "10m",
      state: "ok",
      questions: { a: { type: "noul", instructions: "Is this text empty?" } },
    }),
    signal: AbortSignal.timeout(120000),
  });
} catch {}
